use laravel::auth::Authenticated;
use laravel::db::{self, col};
use laravel::numeric::Decimal;
use laravel::prelude::*;
use laravel::time::Timestamp;
use laravel::validation::{InvalidInput, invalid};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};

use crate::http::resources::{ItemResource, ItemRow, Ref, UomRef};
use crate::models::{Item, ItemCategory, TrackingType, Uom, User, log_activity};

#[derive(Clone, Copy, Debug, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum Trashed {
    With,
    Only,
}

#[derive(Clone, Copy, Debug, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum SortColumn {
    Id,
    Sku,
    Name,
    TrackingType,
    ReorderPoint,
    StandardCostCentavos,
    IsActive,
    CreatedAt,
    UpdatedAt,
}

impl SortColumn {
    fn column(self) -> &'static str {
        match self {
            Self::Id => "items.id",
            Self::Sku => "items.sku",
            Self::Name => "items.name",
            Self::TrackingType => "items.tracking_type",
            Self::ReorderPoint => "items.reorder_point",
            Self::StandardCostCentavos => "items.standard_cost_centavos",
            Self::IsActive => "items.is_active",
            Self::CreatedAt => "items.created_at",
            Self::UpdatedAt => "items.updated_at",
        }
    }
}

#[derive(Clone, Copy, Debug, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum SortDir {
    Asc,
    Desc,
}

/// GET /items query string. Bad values are dropped rather than rejected.
#[laravel::query]
pub struct ItemFilters {
    #[default]
    #[validate(max_length(100))]
    search: String,
    item_category_id: Option<u64>,
    tracking_type: Option<TrackingType>,
    #[validate(max_value(1))]
    active: Option<u8>,
    trashed: Option<Trashed>,
    sort_by: Option<SortColumn>,
    sort_dir: Option<SortDir>,
    #[default = 25]
    #[validate(min_value(1), max_value(100))]
    per_page: u64,
}

/// POST and PUT /items body. `standardCost` is pesos; the table stores centavos.
#[laravel::input]
#[validate(authenticated)]
#[serde(rename_all = "camelCase")]
pub struct ItemInput {
    #[transform(uppercase)]
    #[validate(required, max_length(60), label = "SKU")]
    sku: String,
    #[validate(required, max_length(200))]
    name: String,
    description: Option<String>,
    #[validate(
        exists(ItemCategory::id).message("The selected category does not exist."),
        label = "category"
    )]
    item_category_id: Option<u64>,
    #[validate(
        required,
        exists(Uom::id).message("The selected unit of measure does not exist."),
        label = "base unit of measure"
    )]
    base_uom_id: Option<u64>,
    #[validate(required, label = "tracking type")]
    tracking_type: TrackingType,
    #[validate(min_value(0), label = "reorder point")]
    reorder_point: Option<Decimal>,
    #[validate(min_value(0), label = "reorder quantity")]
    reorder_qty: Option<Decimal>,
    #[validate(min_value(0), label = "minimum stock")]
    min_stock: Option<Decimal>,
    #[validate(min_value(0), label = "maximum stock")]
    max_stock: Option<Decimal>,
    #[validate(min_value(0), max_value(99999999), label = "standard cost")]
    standard_cost: Option<Decimal>,
    #[validate(min_value(0), label = "weight")]
    weight_kg: Option<Decimal>,
    #[validate(min_value(0), label = "volume")]
    volume_m3: Option<Decimal>,
    #[validate(max_value(36500), label = "shelf life")]
    shelf_life_days: Option<u16>,
    is_active: Option<bool>,
}

impl ItemInput {
    fn base_uom_id(&self) -> u64 {
        self.base_uom_id.unwrap_or_default()
    }

    fn standard_cost_centavos(&self) -> Option<i64> {
        self.standard_cost.as_ref().map(|pesos| {
            let pesos: f64 = pesos.to_string().parse().unwrap_or_default();
            (pesos * 100.0).round() as i64
        })
    }
}

pub async fn index(Query(filters): Query<ItemFilters>) -> laravel::Result<Json<Value>> {
    let search = filters.search.clone();
    let sort = col(filters.sort_by.unwrap_or(SortColumn::Id).column());
    let sort = match filters.sort_dir {
        Some(SortDir::Asc) => sort.asc(),
        _ => sort.desc(),
    };

    let page = with_trashed(rows(), filters.trashed)
        .when(!search.is_empty(), |query| {
            query.filter(col("items.sku").contains(search.clone()) | col("items.name").contains(search.clone()))
        })
        .when_some(filters.item_category_id, |query, id| {
            query.filter(col("items.item_category_id").eq(id))
        })
        .when_some(filters.tracking_type, |query, tracking| {
            query.filter(col("items.tracking_type").eq(tracking.as_str()))
        })
        .when_some(filters.active, |query, active| {
            query.filter(col("items.is_active").eq(active == 1))
        })
        .order_by(sort)
        .paginate::<ItemRow>(filters.per_page)
        .await?;

    let meta = json!({
        "current_page": page.current_page(),
        "last_page": page.last_page(),
        "per_page": page.per_page(),
        "total": page.total(),
    });
    let data: Vec<ItemResource> = page.into_items().into_iter().map(ItemResource::from).collect();

    Ok(Json(json!({ "data": data, "meta": meta })))
}

/// GET /items/options: everything the item form's dropdowns need.
pub async fn options() -> laravel::Result<Json<Value>> {
    let categories: Vec<Ref> = ItemCategory::query()
        .filter(ItemCategory::is_active.eq(true))
        .order_by(ItemCategory::name)
        .get()
        .await?
        .into_iter()
        .map(|category| Ref {
            id: category.id,
            code: category.code,
            name: category.name,
        })
        .collect();

    let uoms: Vec<UomRef> = Uom::query()
        .filter(Uom::is_active.eq(true))
        .order_by(Uom::code)
        .get()
        .await?
        .into_iter()
        .map(|uom| UomRef {
            id: uom.id,
            code: uom.code,
            name: uom.name,
            precision: uom.precision,
        })
        .collect();

    let tracking_types: Vec<Value> = [TrackingType::Untracked, TrackingType::Lot, TrackingType::Serial]
        .into_iter()
        .map(|tracking| json!({ "value": tracking, "label": tracking.label() }))
        .collect();

    Ok(Json(json!({
        "data": { "categories": categories, "uoms": uoms, "trackingTypes": tracking_types }
    })))
}

pub async fn show(Params(id): Params<u64>) -> laravel::Result<Json<Value>> {
    Ok(Json(json!({ "data": find_row(id, None).await? })))
}

pub async fn store(
    Authenticated(user): Authenticated<User>,
    Valid(input): Valid<ItemInput>,
) -> laravel::Result<Response> {
    ensure_sku_is_free(&input.sku, None).await?;
    ensure_stock_range(input.min_stock.as_ref(), input.max_stock.as_ref())?;

    let item = db::transaction(async |_| {
        let mut create = Item::create()
            .sku(&input.sku)
            .name(&input.name)
            .description(input.description.clone())
            .item_category_id(input.item_category_id)
            .base_uom_id(input.base_uom_id())
            .tracking_type(input.tracking_type)
            .max_stock(input.max_stock.clone())
            .weight_kg(input.weight_kg.clone())
            .volume_m3(input.volume_m3.clone())
            .shelf_life_days(input.shelf_life_days)
            .created_by(user.id);

        if let Some(value) = &input.reorder_point {
            create = create.reorder_point(value);
        }
        if let Some(value) = &input.reorder_qty {
            create = create.reorder_qty(value);
        }
        if let Some(value) = &input.min_stock {
            create = create.min_stock(value);
        }
        if let Some(value) = input.standard_cost_centavos() {
            create = create.standard_cost_centavos(value);
        }
        if let Some(value) = input.is_active {
            create = create.is_active(value);
        }

        let item = create.await?;

        // Every item needs one scannable form, or receiving has nothing to match a barcode to...
        db::table("item_uoms")
            .insert(db::values! {
                item_id: item.id,
                uom_id: item.base_uom_id,
                factor: 1,
                is_default_sale: true,
                created_by: user.id,
                created_at: laravel::now(),
                updated_at: laravel::now(),
            })
            .await?;

        Ok(item)
    })
    .await?;

    log_activity(user.id, "Item", item.id, "created").await?;

    Ok(Json(json!({ "data": find_row(item.id, None).await? })).with_status(StatusCode::CREATED))
}

pub async fn update(
    Authenticated(user): Authenticated<User>,
    Params(id): Params<u64>,
    Valid(input): Valid<ItemInput>,
) -> laravel::Result<Json<Value>> {
    let mut item = Item::find_live(id).await?;

    ensure_sku_is_free(&input.sku, Some(id)).await?;
    ensure_stock_range(
        Some(input.min_stock.as_ref().unwrap_or(&item.min_stock)),
        input.max_stock.as_ref(),
    )?;
    ensure_stock_keeps_meaning(&item, &input).await?;

    let mut update = item
        .update()
        .sku(&input.sku)
        .name(&input.name)
        .description(input.description.clone())
        .item_category_id(input.item_category_id)
        .base_uom_id(input.base_uom_id())
        .tracking_type(input.tracking_type)
        .max_stock(input.max_stock.clone())
        .weight_kg(input.weight_kg.clone())
        .volume_m3(input.volume_m3.clone())
        .shelf_life_days(input.shelf_life_days)
        .updated_by(user.id);

    if let Some(value) = &input.reorder_point {
        update = update.reorder_point(value);
    }
    if let Some(value) = &input.reorder_qty {
        update = update.reorder_qty(value);
    }
    if let Some(value) = &input.min_stock {
        update = update.min_stock(value);
    }
    if let Some(value) = input.standard_cost_centavos() {
        update = update.standard_cost_centavos(value);
    }
    if let Some(value) = input.is_active {
        update = update.is_active(value);
    }

    update.await?;
    log_activity(user.id, "Item", id, "updated").await?;

    Ok(Json(json!({ "data": find_row(id, None).await? })))
}

/// DELETE /items/{id}: a soft delete, refused while the item still has stock.
pub async fn destroy(Authenticated(user): Authenticated<User>, Params(id): Params<u64>) -> laravel::Result<Response> {
    let mut item = Item::find_live(id).await?;

    if item.has_stock_on_hand().await? {
        let message = "Cannot delete an item that still has stock on hand. Set it to inactive instead.";
        return Ok(Json(json!({ "message": message })).with_status(StatusCode::UNPROCESSABLE_ENTITY));
    }

    item.update().deleted_at(laravel::now()).await?;
    log_activity(user.id, "Item", id, "deleted").await?;

    Ok(Json(json!({ "message": "Deleted successfully." })).into_response())
}

/// PATCH /items/{id}/restore
pub async fn restore(
    Authenticated(user): Authenticated<User>,
    Params(id): Params<u64>,
) -> laravel::Result<Json<Value>> {
    let mut item = Item::query()
        .filter(Item::id.eq(id) & Item::deleted_at.is_not_null())
        .first_or_fail()
        .await?;

    item.update().deleted_at(None::<Timestamp>).await?;
    log_activity(user.id, "Item", id, "restored").await?;

    Ok(Json(json!({ "data": find_row(id, None).await? })))
}

/// Items joined with category, base unit and on-hand stock summed over every location.
pub fn rows() -> db::Builder {
    let stock = db::table("stocks")
        .select(("item_id", col("qty_on_hand").sum().alias("on_hand")))
        .group_by(["item_id"]);

    db::table("items")
        .join("uoms", col("uoms.id").eq(col("items.base_uom_id")))
        .left_join(
            "item_categories",
            col("item_categories.id").eq(col("items.item_category_id")),
        )
        .left_join(db::sub(stock, "stock"), col("stock.item_id").eq(col("items.id")))
        .select([
            "items.id",
            "items.sku",
            "items.name",
            "items.description",
            "items.item_category_id",
            "item_categories.code as category_code",
            "item_categories.name as category_name",
            "items.base_uom_id",
            "uoms.code as uom_code",
            "uoms.name as uom_name",
            "uoms.precision as uom_precision",
            "items.tracking_type",
            "items.reorder_point",
            "items.reorder_qty",
            "items.min_stock",
            "items.max_stock",
            "items.standard_cost_centavos",
            "items.weight_kg",
            "items.volume_m3",
            "items.shelf_life_days",
            "items.is_active",
            "items.created_by",
            "items.updated_by",
            "items.created_at",
            "items.updated_at",
            "items.deleted_at",
        ])
        .add_select([db::raw!("coalesce(stock.on_hand, 0)").alias("on_hand")])
}

fn with_trashed(query: db::Builder, trashed: Option<Trashed>) -> db::Builder {
    match trashed {
        None => query.filter(col("items.deleted_at").is_null()),
        Some(Trashed::With) => query,
        Some(Trashed::Only) => query.filter(col("items.deleted_at").is_not_null()),
    }
}

async fn find_row(id: u64, trashed: Option<Trashed>) -> laravel::Result<ItemResource> {
    let row: ItemRow = with_trashed(rows(), trashed)
        .filter(col("items.id").eq(id))
        .first()
        .await?
        .or_abort(404)?;

    Ok(row.into())
}

/// The unique index covers soft-deleted rows too, so the check must as well.
async fn ensure_sku_is_free(sku: &str, except: Option<u64>) -> laravel::Result<()> {
    let taken = Item::query()
        .filter(Item::sku.eq(sku))
        .when_some(except, |query, id| query.filter(Item::id.ne(id)))
        .exists()
        .await?;

    if taken {
        invalid!(sku => "This SKU is already in use (including deleted items).");
    }

    Ok(())
}

/// `maxStock` may be empty (no ceiling) but never below `minStock`.
fn ensure_stock_range(min: Option<&Decimal>, max: Option<&Decimal>) -> laravel::Result<()> {
    let zero = Decimal::from(0);

    if let Some(max) = max
        && max < min.unwrap_or(&zero)
    {
        invalid!("maxStock" =>"Maximum stock cannot be lower than minimum stock.");
    }

    Ok(())
}

/// With stock on hand, a new unit or tracking type would change what existing quantities mean.
async fn ensure_stock_keeps_meaning(item: &Item, input: &ItemInput) -> laravel::Result<()> {
    let message = "Cannot change this while the item has stock on hand. Move the stock out first.";
    let mut errors = InvalidInput::new();

    if input.tracking_type != item.tracking_type {
        errors.add("trackingType", message);
    }
    if input.base_uom_id() != item.base_uom_id {
        errors.add("baseUomId", message);
    }

    if !errors.is_empty() && item.has_stock_on_hand().await? {
        return Err(errors.into());
    }

    Ok(())
}
