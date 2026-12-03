use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("items", |table| {
            table.id();
            table.string("sku").length(60).unique();
            table.string("name").length(200);
            table.text("description").nullable();
            table.foreign_id("item_category_id").nullable().constrained().null_on_delete();
            table.foreign_id("base_uom_id").references("uoms").restrict_on_delete();
            table.enumeration("tracking_type", ["none", "lot", "serial"]).default("none");
            table.decimal("reorder_point", 18, 4).default(0);
            table.decimal("reorder_qty", 18, 4).default(0);
            table.decimal("min_stock", 18, 4).default(0);
            table.decimal("max_stock", 18, 4).nullable();
            // Money as integer centavos, never a float: 150.00 pesos is 15000...
            table.big_integer("standard_cost_centavos").default(0);
            table.decimal("weight_kg", 12, 3).nullable();
            table.decimal("volume_m3", 12, 4).nullable();
            table.small_integer("shelf_life_days").unsigned().nullable();
            table.boolean("is_active").default(true);
            table.integer("created_by").nullable();
            table.integer("updated_by").nullable();
            table.timestamps();

            // users.id is a signed INT (it belongs to the FastAPI schema)...
            table.foreign(["created_by"]).references("users", ["id"]).null_on_delete();
            table.foreign(["updated_by"]).references("users", ["id"]).null_on_delete();
            table.soft_deletes();

            table.index(["is_active", "item_category_id"]);
        })
        .await
}
