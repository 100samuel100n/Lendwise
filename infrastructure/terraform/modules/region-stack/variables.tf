variable "name" { type = string }
variable "stack" { type = object({ region = string, domain_public = string, domain_api = string }) }
variable "image_tag" { type = string }
variable "ecr_repo_prefix" { type = string }
variable "alert_email" { type = string }
variable "vpc_cidr" { default = "10.40.0.0/16" }
variable "b2_bucket_documents" { type = string }
variable "b2_bucket_audit_archive" { type = string }
variable "b2_endpoint" { type = string }   # e.g. https://s3.eu-central-003.backblazeb2.com
