variable "aws_region" {
  type    = string
  default = "us-east-1"
}

variable "name_suffix" {
  type        = string
  description = "Sufixo único e curto para nomes globais, por exemplo alanb01."
}

variable "bda_project_arn" { type = string }
variable "bda_document_blueprint_arn" { type = string }
variable "bda_image_blueprint_arn" { type = string }
variable "bda_profile_arn" { type = string }

variable "poc_access_key" {
  type        = string
  sensitive   = true
  default     = null
  description = "Chave compartilhada opcional da PoC. Não use em produção."
}

variable "max_file_size_bytes" {
  type    = number
  default = 10485760
}
