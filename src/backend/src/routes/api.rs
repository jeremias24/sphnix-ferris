use laravel::auth::Authenticate;
use laravel::http::middleware::Throttle;
use laravel::prelude::*;

use crate::http::guards::ApiTokens;
use crate::http::handlers::{dashboard, items, password, session};

// Mounted under /api/v1 (see app.rs). Same shape as a Laravel PHP + Sanctum API, which the React app expects.
pub fn routes(route: &mut Router) {
    route
        .post("/login", session::store)
        .middleware(Throttle::per_minute(5).bucket("login"));

    route.middleware(Authenticate::via::<ApiTokens>()).group(|route| {
        route.post("/verify-token", session::show);
        route.post("/logout", session::destroy);
        route
            .post("/change-password", password::update)
            .middleware(Throttle::per_minute(5).bucket("change-password"));

        route.get("/dashboard", dashboard::show);

        route.get("/items/options", items::options);
        route.get("/items", items::index);
        route.post("/items", items::store);
        route.get("/items/{item}", items::show);
        route.put("/items/{item}", items::update);
        route.patch("/items/{item}", items::update);
        route.delete("/items/{item}", items::destroy);
        route.patch("/items/{item}/restore", items::restore);
    });

    route.fallback(async || laravel::abort(404));
}
