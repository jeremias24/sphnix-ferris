use laravel::db::AnyTransaction;

/// Stock balance per item and location (a simplified WMS: no warehouse or lot tables).
pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("stocks", |table| {
            table.id();
            table.foreign_id("item_id").constrained().cascade_on_delete();
            table.string("location_code").length(30);
            table.string("lot_number").length(60).nullable();
            table.decimal("qty_on_hand", 18, 4).default(0);
            table.decimal("qty_reserved", 18, 4).default(0);
            table.timestamp("last_movement_at").nullable();
            table.timestamps();

            table.unique(["location_code", "item_id", "lot_number"]).name("stocks_bucket_unique");
        })
        .await
}
