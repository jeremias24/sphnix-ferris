use laravel::config::Section;

#[derive(Debug, Clone, Section)]
pub struct Sentry {
    #[env("SENTRY_DSN")]
    pub dsn: Option<String>,
}

/// The first login, created by the `admin` seeder. Without ADMIN_PASSWORD a password is generated.
#[derive(Debug, Clone, Section)]
pub struct Admin {
    #[env("ADMIN_USERNAME", default = "admin")]
    pub username: String,
    #[env("ADMIN_NAME", default = "Administrator")]
    pub name: String,
    #[env("ADMIN_EMAIL", default = "admin@example.com")]
    pub email: String,
    #[env("ADMIN_PASSWORD")]
    pub password: Option<String>,
}
