mod admin;
mod catalog;

use laravel::db::seeder;

pub use admin::admin;
pub use catalog::catalog;

/// `laravel db:seed`: the admin login plus demo units, categories, items and stock.
#[seeder(default, without_events)]
pub async fn database() -> laravel::Result<()> {
    admin().await?;
    catalog().await?;

    Ok(())
}
