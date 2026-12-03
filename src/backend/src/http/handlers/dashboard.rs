use laravel::db::{self, col};
use laravel::prelude::*;
use laravel::time::{Dates, Timestamp};
use serde::Serialize;
use serde_json::{Value, json};

use crate::http::handlers::items::rows;
use crate::http::resources::ItemRow;

const LIST_LIMIT: u64 = 8;

#[derive(db::FromRow)]
struct Kpis {
    active_items: i64,
    needs_reorder: i64,
    out_of_stock: i64,
    value_centavos: i64,
}

#[derive(db::FromRow, Serialize)]
#[serde(rename_all = "camelCase")]
struct CategoryValue {
    name: String,
    items: i64,
    value_centavos: i64,
}

#[derive(db::FromRow)]
struct ActivityRow {
    id: u64,
    action: String,
    subject_type: String,
    subject_id: u64,
    user_name: Option<String>,
    created_at: Timestamp,
}

/// GET /dashboard: KPIs, items to reorder, stock value by category, recent activity.
pub async fn show() -> laravel::Result<Json<Value>> {
    Ok(Json(json!({
        "data": {
            "kpis": kpis().await?,
            "needsReorder": needs_reorder().await?,
            "byCategory": by_category().await?,
            "recentActivity": recent_activity().await?,
        }
    })))
}

/// Active, non-deleted items as a derived table, so outer queries can filter on `on_hand`.
fn active_items() -> db::Builder {
    let items = rows().filter(col("items.is_active").eq(true) & col("items.deleted_at").is_null());

    db::table(db::sub(items, "i"))
}

async fn kpis() -> laravel::Result<Value> {
    let row: Kpis = active_items()
        .select([
            db::raw!("count(*)").alias("active_items"),
            db::raw!("cast(coalesce(sum(case when reorder_point > 0 and on_hand <= reorder_point then 1 else 0 end), 0) as signed)")
                .alias("needs_reorder"),
            db::raw!("cast(coalesce(sum(case when on_hand <= 0 then 1 else 0 end), 0) as signed)").alias("out_of_stock"),
            db::raw!("cast(round(coalesce(sum(on_hand * standard_cost_centavos), 0)) as signed)").alias("value_centavos"),
        ])
        .first()
        .await?
        .or_abort(500)?;

    Ok(json!({
        "activeItems": row.active_items,
        "needsReorder": row.needs_reorder,
        "outOfStock": row.out_of_stock,
        "stockValueCentavos": row.value_centavos,
    }))
}

/// Emptiest first, relative to the reorder point.
async fn needs_reorder() -> laravel::Result<Vec<Value>> {
    let rows: Vec<ItemRow> = active_items()
        .filter(col("reorder_point").gt(0) & col("on_hand").le(col("reorder_point")))
        .order_by(db::raw!("on_hand / reorder_point"))
        .order_by("sku")
        .limit(LIST_LIMIT)
        .get()
        .await?;

    Ok(rows
        .into_iter()
        .map(|row| {
            json!({
                "id": row.id,
                "sku": row.sku,
                "name": row.name,
                "uom": { "code": row.uom_code, "precision": row.uom_precision },
                "onHand": row.on_hand.to_string(),
                "reorderPoint": row.reorder_point.to_string(),
                "reorderQty": row.reorder_qty.to_string(),
                "minStock": row.min_stock.to_string(),
                "maxStock": row.max_stock.map(|value| value.to_string()),
            })
        })
        .collect())
}

async fn by_category() -> laravel::Result<Vec<CategoryValue>> {
    active_items()
        .select([
            db::raw!("coalesce(category_name, 'Uncategorized')").alias("name"),
            db::raw!("count(*)").alias("items"),
            db::raw!("cast(round(coalesce(sum(on_hand * standard_cost_centavos), 0)) as signed)")
                .alias("value_centavos"),
        ])
        .group_by(["category_name"])
        .order_by(db::raw!("value_centavos").desc())
        .limit(LIST_LIMIT)
        .get()
        .await
}

async fn recent_activity() -> laravel::Result<Vec<Value>> {
    let rows: Vec<ActivityRow> = db::table("activity_logs")
        .left_join("users", col("users.id").eq(col("activity_logs.user_id")))
        .select([
            "activity_logs.id",
            "activity_logs.action",
            "activity_logs.subject_type",
            "activity_logs.subject_id",
            "activity_logs.created_at",
        ])
        .add_select([db::raw!(
            "coalesce(nullif(trim(concat_ws(' ', users.first_name, users.last_name)), ''), users.username)"
        )
        .alias("user_name")])
        .order_by(col("activity_logs.created_at").desc())
        .order_by(col("activity_logs.id").desc())
        .limit(LIST_LIMIT)
        .get()
        .await?;

    Ok(rows
        .into_iter()
        .map(|row| {
            json!({
                "id": row.id,
                "action": row.action,
                "subjectType": row.subject_type,
                "subjectId": row.subject_id,
                "userName": row.user_name,
                "createdAt": row.created_at.format("%Y-%m-%d %H:%M:%S").to_string(),
            })
        })
        .collect())
}
