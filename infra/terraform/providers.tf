provider "aws" {
  region = var.aws_region

  default_tags {
    tags = {
      Project     = "poc-document-intelligence"
      Environment = "poc"
      ManagedBy   = "terraform"
    }
  }
}
