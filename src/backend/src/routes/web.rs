use laravel::http::middleware::PreventRequestForgery;
use laravel::prelude::*;
use serde_json::json;

// API only: the React app in ../frontend is served by its own Vite container.
pub fn routes(route: &mut Router) {
    route.get("/", async || Json(json!({ "app": "sphnix-ferris", "api": "/api/v1" })));

    route
        .fallback(async || laravel::abort(404))
        .without_middleware::<PreventRequestForgery>();
}
