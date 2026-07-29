output "frontend_url" { value = "https://${aws_cloudfront_distribution.frontend.domain_name}" }
output "api_url" { value = aws_apigatewayv2_stage.default.invoke_url }
output "data_bucket_name" { value = aws_s3_bucket.data.id }
output "kms_key_arn" { value = aws_kms_key.data.arn }
