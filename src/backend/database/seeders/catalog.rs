use laravel::db::{self, col, seeder, values};

/// Demo units, categories, items and stock, chosen so the dashboard shows every state:
/// sardines below their reorder point, cement out of stock, the rest healthy.
/// Safe to re-run: rows are matched by code or SKU.
#[seeder]
pub async fn catalog() -> laravel::Result<()> {
    for (code, name, precision) in [
        ("PCS", "Pieces", 0),
        ("BOX", "Box", 0),
        ("KG", "Kilogram", 3),
        ("L", "Liter", 3),
    ] {
        db::table("uoms")
            .insert_or_ignore(values! { code: code, name: name, precision: precision, created_at: laravel::now(), updated_at: laravel::now() })
            .await?;
    }

    for (code, name) in [
        ("FOOD", "Canned Goods"),
        ("TOOLS", "Power Tools"),
        ("BUILD", "Construction"),
    ] {
        db::table("item_categories")
            .insert_or_ignore(
                values! { code: code, name: name, created_at: laravel::now(), updated_at: laravel::now() },
            )
            .await?;
    }

    // sku, name, category, unit, tracking, reorder point, reorder qty, cost (centavos), on hand
    let items = [
        (
            "SKU-0001",
            "Corned Beef 150g",
            "FOOD",
            "PCS",
            "none",
            "100",
            "200",
            4_500,
            "320",
        ),
        (
            "SKU-0002",
            "Sardines in Tomato Sauce 155g",
            "FOOD",
            "PCS",
            "lot",
            "240",
            "480",
            2_200,
            "180",
        ),
        (
            "SKU-0003",
            "Cordless Drill 18V",
            "TOOLS",
            "PCS",
            "serial",
            "5",
            "10",
            389_900,
            "12",
        ),
        (
            "SKU-0004",
            "Portland Cement 40kg",
            "BUILD",
            "BOX",
            "none",
            "20",
            "50",
            26_500,
            "0",
        ),
        (
            "SKU-0005",
            "Rice, Well-milled",
            "FOOD",
            "KG",
            "none",
            "50",
            "500",
            5_200,
            "740.5",
        ),
    ];

    for (sku, name, category, uom, tracking, reorder_point, reorder_qty, cost, on_hand) in items {
        if db::table("items").filter(col("sku").eq(sku)).exists().await? {
            continue;
        }

        let category_id: Option<u64> = db::table("item_categories")
            .filter(col("code").eq(category))
            .value("id")
            .await?;
        let uom_id: Option<u64> = db::table("uoms").filter(col("code").eq(uom)).value("id").await?;

        let item_id = db::table("items")
            .insert_get_id(
                values! {
                    sku: sku,
                    name: name,
                    item_category_id: category_id,
                    base_uom_id: uom_id,
                    tracking_type: tracking,
                    reorder_point: reorder_point,
                    reorder_qty: reorder_qty,
                    standard_cost_centavos: cost,
                    created_at: laravel::now(),
                    updated_at: laravel::now(),
                },
                "id",
            )
            .await?;

        db::table("item_uoms")
            .insert(values! { item_id: item_id, uom_id: uom_id, factor: 1, is_default_sale: true, created_at: laravel::now(), updated_at: laravel::now() })
            .await?;

        db::table("stocks")
            .insert(values! { item_id: item_id, location_code: "A-01-01-01", qty_on_hand: on_hand, created_at: laravel::now(), updated_at: laravel::now() })
            .await?;
    }

    Ok(())
}
