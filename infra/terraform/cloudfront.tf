resource "aws_cloudfront_origin_access_control" "frontend" {
  name                              = "${local.project_name}-${var.name_suffix}-web"
  description                       = "Private S3 access for the PoC SPA"
  origin_access_control_origin_type = "s3"
  signing_behavior                  = "always"
  signing_protocol                  = "sigv4"
}

resource "aws_cloudfront_distribution" "frontend" {
  enabled             = true
  is_ipv6_enabled     = true
  default_root_object = "index.html"

  origin {
    domain_name              = aws_s3_bucket.data.bucket_regional_domain_name
    origin_id                = "poc-web"
    origin_path              = "/web"
    origin_access_control_id = aws_cloudfront_origin_access_control.frontend.id
  }

  default_cache_behavior {
    target_origin_id       = "poc-web"
    viewer_protocol_policy = "redirect-to-https"
    allowed_methods        = ["GET", "HEAD", "OPTIONS"]
    cached_methods         = ["GET", "HEAD"]
    compress               = true

    forwarded_values {
      query_string = false
      cookies {
        forward = "none"
      }
    }
  }

  custom_error_response {
    error_code            = 403
    response_code         = 200
    response_page_path    = "/index.html"
    error_caching_min_ttl = 0
  }

  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }

  viewer_certificate {
    cloudfront_default_certificate = true
  }
}

data "aws_iam_policy_document" "bucket" {
  statement {
    sid    = "AllowCloudFrontReadWeb"
    effect = "Allow"
    principals {
      type        = "Service"
      identifiers = ["cloudfront.amazonaws.com"]
    }
    actions   = ["s3:GetObject"]
    resources = ["${aws_s3_bucket.data.arn}/web/*"]
    condition {
      test     = "StringEquals"
      variable = "AWS:SourceArn"
      values   = [aws_cloudfront_distribution.frontend.arn]
    }
  }
}

resource "aws_s3_bucket_policy" "data" {
  bucket = aws_s3_bucket.data.id
  policy = data.aws_iam_policy_document.bucket.json
}

locals {
  frontend_files = fileset("${path.module}/../../frontend/dist", "**")
  content_types = {
    "css"  = "text/css"
    "html" = "text/html"
    "js"   = "text/javascript"
    "svg"  = "image/svg+xml"
  }
}

resource "aws_s3_object" "frontend" {
  for_each      = local.frontend_files
  bucket        = aws_s3_bucket.data.id
  key           = "web/${each.value}"
  source        = "${path.module}/../../frontend/dist/${each.value}"
  etag          = filemd5("${path.module}/../../frontend/dist/${each.value}")
  content_type  = lookup(local.content_types, split(".", each.value)[length(split(".", each.value)) - 1], "application/octet-stream")
  cache_control = each.value == "index.html" ? "no-cache" : "public, max-age=31536000, immutable"
}
