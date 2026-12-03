use laravel::Application;
use laravel::foundation::ApplicationBuilder;
use laravel::validation::PasswordRule;

use crate::routes;

pub fn configure() -> ApplicationBuilder {
    Application::configure()
        .with_migrations(laravel::db::migrations!("database/migrations"))
        .with_schema(laravel::db::schema!("database/schema"))
        .with_services(|app| {
            app.instance(PasswordRule::min(12).letters().mixed_case().numbers());
        })
        .with_routing(|routing, _| {
            routing
                .web(routes::web::routes)
                .api(routes::api::routes)
                .api_prefix("/api/v1")
                .channels(routes::channels::routes)
                .health("/up");
        })
}

pub fn create() -> Application {
    configure().create()
}
