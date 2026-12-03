use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("item_uoms", |table| {
            table.id();
            table.foreign_id("item_id").constrained().cascade_on_delete();
            table.foreign_id("uom_id").references("uoms").restrict_on_delete();
            // 1 CASE = 24 PCS is factor 24; the base unit's row has factor 1...
            table.decimal("factor", 18, 6).default(1);
            table.string("barcode").length(64).nullable().unique();
            table.boolean("is_default_purchase").default(false);
            table.boolean("is_default_sale").default(false);
            table.integer("created_by").nullable();
            table.integer("updated_by").nullable();
            table.timestamps();

            // users.id is a signed INT (it belongs to the FastAPI schema)...
            table.foreign(["created_by"]).references("users", ["id"]).null_on_delete();
            table.foreign(["updated_by"]).references("users", ["id"]).null_on_delete();

            table.unique(["item_id", "uom_id"]);
        })
        .await
}
