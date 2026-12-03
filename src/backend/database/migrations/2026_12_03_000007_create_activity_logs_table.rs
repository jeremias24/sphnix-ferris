use laravel::db::{self, AnyTransaction};

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("activity_logs", |table| {
            table.id();
            table.integer("user_id").nullable();
            table.string("subject_type").length(60);
            table.big_integer("subject_id").unsigned();
            table.string("action").length(60);
            table.timestamp("created_at").default(db::raw!("current_timestamp"));

            table.foreign(["user_id"]).references("users", ["id"]).null_on_delete();
            table.index(["subject_type", "subject_id"]);
            table.index(["user_id", "created_at"]);
        })
        .await
}
