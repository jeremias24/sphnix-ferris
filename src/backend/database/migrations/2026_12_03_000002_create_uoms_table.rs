use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("uoms", |table| {
            table.id();
            table.string("code").length(12).unique();
            table.string("name").length(60);
            table.tiny_integer("precision").unsigned().default(0);
            table.boolean("is_active").default(true);
            table.timestamps();
        })
        .await
}
