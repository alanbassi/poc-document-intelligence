locals {
  project_name = "poc-document-intelligence"
  bucket_name  = "${local.project_name}-${var.name_suffix}"
  api_name     = "${local.project_name}-${var.name_suffix}"
}
