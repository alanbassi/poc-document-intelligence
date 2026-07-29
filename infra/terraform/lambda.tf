data "archive_file" "lambda" {
  type        = "zip"
  source_file = "${path.module}/../../backend/dist/handler.mjs"
  output_path = "${path.module}/.build/lambda.zip"
}

resource "aws_lambda_function" "api" {
  function_name    = "${local.project_name}-${var.name_suffix}"
  role             = aws_iam_role.lambda.arn
  runtime          = "nodejs22.x"
  handler          = "handler.handler"
  filename         = data.archive_file.lambda.output_path
  source_code_hash = data.archive_file.lambda.output_base64sha256
  timeout          = 30
  memory_size      = 512

  environment {
    variables = {
      DATA_BUCKET                = aws_s3_bucket.data.id
      DOCUMENTS_TABLE            = aws_dynamodb_table.documents.name
      KMS_KEY_ARN                = aws_kms_key.data.arn
      BDA_PROJECT_ARN            = var.bda_project_arn
      BDA_DOCUMENT_BLUEPRINT_ARN = var.bda_document_blueprint_arn
      BDA_IMAGE_BLUEPRINT_ARN    = var.bda_image_blueprint_arn
      BDA_PROFILE_ARN            = var.bda_profile_arn
      RESULT_TTL_DAYS            = "7"
      MAX_FILE_SIZE_BYTES        = tostring(var.max_file_size_bytes)
      UPLOAD_EXPIRES_SECONDS     = "300"
      POC_ACCESS_KEY             = coalesce(var.poc_access_key, "")
    }
  }
}

resource "aws_cloudwatch_log_group" "api" {
  name              = "/aws/lambda/${aws_lambda_function.api.function_name}"
  retention_in_days = 7
}
