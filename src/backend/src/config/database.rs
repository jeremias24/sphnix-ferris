use laravel::config::database::{ConnectionConfig, Database};
use laravel::config::{self, Env};

#[config::section]
fn database(env: &Env) -> Database {
    let mut database = Database::from_env(env);

    database
        .add_connection(
            "mysql",
            ConnectionConfig::new("mysql://sphnix_ferris@mysql:3306/sphnix_ferris"),
        )
        .apply_env(env);

    database
}
