use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("personal_access_tokens", |table| {
            table.id();
            table.integer("user_id");
            table.string("name");
            table.string("token").length(64).unique();
            table.timestamp("last_used_at").nullable();
            table.timestamp("expires_at").nullable().index();
            table.timestamps();

            table.foreign(["user_id"]).references("users", ["id"]).cascade_on_delete();
        })
        .await
}
