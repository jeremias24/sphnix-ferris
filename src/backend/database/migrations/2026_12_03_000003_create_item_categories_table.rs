use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("item_categories", |table| {
            table.id();
            table.foreign_id("parent_id").nullable().references("item_categories").null_on_delete();
            table.string("code").length(30).unique();
            table.string("name").length(150);
            table.boolean("is_active").default(true);
            table.integer("created_by").nullable();
            table.integer("updated_by").nullable();
            table.timestamps();

            // users.id is a signed INT (it belongs to the FastAPI schema)...
            table.foreign(["created_by"]).references("users", ["id"]).null_on_delete();
            table.foreign(["updated_by"]).references("users", ["id"]).null_on_delete();
        })
        .await
}
