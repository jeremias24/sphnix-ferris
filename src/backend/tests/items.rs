use app::models::{PersonalAccessToken, User};
use app::seeders;
use laravel::testing::prelude::*;

async fn signed_in(app: &Application) -> laravel::Result<String> {
    app.seed(seeders::catalog).await;
    let user = User::factory().create().await?;

    PersonalAccessToken::issue(&user, None).await
}

async fn pcs_id(app: &Application, token: &str) -> serde_json::Value {
    let options = app.get("/api/v1/items/options").token(token).await;

    options.json()["data"]["uoms"]
        .as_array()
        .unwrap()
        .iter()
        .find(|uom| uom["code"] == "PCS")
        .unwrap()["id"]
        .clone()
}

#[laravel::test]
async fn items_are_listed_with_stock_and_pagination(app: Application) -> laravel::Result<()> {
    let token = signed_in(&app).await?;

    app.get("/api/v1/items?per_page=2&sort_by=sku&sort_dir=asc")
        .token(&token)
        .await
        .assert_ok()
        .assert_json_count_at("data", 2)
        .assert_json_path("data.0.sku", "SKU-0001")
        .assert_json_path("data.0.baseUom.code", "PCS")
        .assert_json_path("meta.total", 5)
        .assert_json_path("meta.last_page", 3);

    Ok(())
}

#[laravel::test]
async fn an_item_can_be_created_updated_deleted_and_restored(app: Application) -> laravel::Result<()> {
    let token = signed_in(&app).await?;
    let pcs = pcs_id(&app, &token).await;

    let body = json!({
        "sku": "new-1",
        "name": "New Thing",
        "description": null,
        "itemCategoryId": null,
        "baseUomId": pcs,
        "trackingType": "none",
        "reorderPoint": 5,
        "reorderQty": 10,
        "minStock": 1,
        "maxStock": null,
        "standardCost": 12.5,
        "weightKg": null,
        "volumeM3": null,
        "shelfLifeDays": null,
        "isActive": true,
    });

    let created = app.post("/api/v1/items").token(&token).json(body.clone()).await;
    created
        .assert_created()
        .assert_json_path("data.sku", "NEW-1")
        .assert_json_path("data.standardCostCentavos", 1250);
    let id = created.json()["data"]["id"].as_u64().unwrap();

    let mut renamed = body.clone();
    renamed["name"] = json!("Renamed");
    app.put(format!("/api/v1/items/{id}"))
        .token(&token)
        .json(renamed)
        .await
        .assert_ok()
        .assert_json_path("data.name", "Renamed");

    app.delete(format!("/api/v1/items/{id}"))
        .token(&token)
        .json(json!({}))
        .await
        .assert_ok();
    app.get(format!("/api/v1/items/{id}"))
        .token(&token)
        .json(json!({}))
        .await
        .assert_not_found();

    app.patch(format!("/api/v1/items/{id}/restore"))
        .token(&token)
        .await
        .assert_ok()
        .assert_json_path("data.name", "Renamed");

    Ok(())
}

#[laravel::test]
async fn invalid_items_report_camel_case_fields(app: Application) -> laravel::Result<()> {
    let token = signed_in(&app).await?;

    app.post("/api/v1/items")
        .token(&token)
        .json(json!({ "sku": "NEW-1", "name": "", "baseUomId": null, "trackingType": "none" }))
        .await
        .assert_unprocessable()
        .assert_invalid(&["name", "baseUomId"]);

    app.post("/api/v1/items")
        .token(&token)
        .json(json!({ "sku": "sku-0001", "name": "Copy", "baseUomId": pcs_id(&app, &token).await, "trackingType": "none" }))
        .await
        .assert_unprocessable()
        .assert_invalid(&["sku"]);

    Ok(())
}

#[laravel::test]
async fn items_with_stock_cannot_be_deleted(app: Application) -> laravel::Result<()> {
    let token = signed_in(&app).await?;
    let list = app.get("/api/v1/items?search=SKU-0001").token(&token).await;
    let id = list.json()["data"][0]["id"].as_u64().unwrap();

    app.delete(format!("/api/v1/items/{id}"))
        .token(&token)
        .json(json!({}))
        .await
        .assert_unprocessable();

    Ok(())
}

#[laravel::test]
async fn the_dashboard_summarises_stock(app: Application) -> laravel::Result<()> {
    let token = signed_in(&app).await?;

    app.get("/api/v1/dashboard")
        .token(&token)
        .await
        .assert_ok()
        .assert_json_path("data.kpis.activeItems", 5)
        .assert_json_path("data.kpis.outOfStock", 1)
        .assert_json_path("data.kpis.needsReorder", 2)
        .assert_json_path("data.needsReorder.0.sku", "SKU-0004");

    Ok(())
}
