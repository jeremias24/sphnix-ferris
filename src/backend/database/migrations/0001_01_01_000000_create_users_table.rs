use laravel::db::AnyTransaction;

/// `users` is shared with the FastAPI backend (sphnix-app), which owns it through Aerich.
/// On a database where it already exists this migration leaves it untouched; on a fresh
/// database it creates the same columns, so either backend can use the database.
pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    if !tx.schema().has_table("users").await? {
        tx.schema()
            .create("users", |table| {
                // Signed INT, like FastAPI/Tortoise makes it (increments() would be unsigned).
                table.integer("id").auto_increment();
                table.string("username").length(50).unique();
                table.string("email").length(150).nullable().unique();
                table.string("password_hash");
                table.timestamp("password_changed_at").nullable();
                table.string("employee_no").length(30).nullable();
                table.string("first_name").length(60).nullable();
                table.string("last_name").length(60).nullable();
                table.string("section").length(100).nullable();
                table.string("department").length(100).nullable();
                table.string("division").length(100).nullable();
                table.string("position").length(100).nullable();
                table.boolean("is_active");
                table.timestamp("last_login_at").nullable();
                table.timestamp("created_at");
                table.timestamp("updated_at");
            })
            .await?;
    }

    tx.schema()
        .create("sessions", |table| {
            table.string("id").primary();
            table.big_integer("user_id").nullable().index();
            table.string("ip_address").length(45).nullable();
            table.text("user_agent").nullable();
            table.long_text("payload");
            table.timestamp("last_activity").index();
        })
        .await
}
