# Production reference architecture on AWS. One isolated stack PER DATA-RESIDENCY REGION (e.g. eu-west-1 for EU/UK customers,
# us-east-1 for North America, ap-southeast-2 for APAC). Customer data never leaves its regional stack unless a documented,
# approved cross-border transfer exists. NOTE: authored but NOT applied/validated in the build environment — run `terraform validate/plan` and review with your security team.
terraform {
  required_version = ">= 1.6"
  required_providers { aws = { source = "hashicorp/aws", version = "~> 5.60" } }
  # backend "s3" { ... }   # remote state with locking, encrypted, access-restricted
}

variable "stacks" {
  description = "Regional stacks to deploy"
  type = map(object({ region = string, domain_public = string, domain_api = string }))
}
variable "image_tag" { type = string }
variable "ecr_repo_prefix" { type = string }
variable "alert_email" { type = string }
variable "b2_bucket_documents" { type = string }
variable "b2_bucket_audit_archive" { type = string }
variable "b2_endpoint" { type = string }

provider "aws" { alias = "eu_west_1"      region = "eu-west-1" }
provider "aws" { alias = "us_east_1"      region = "us-east-1" }
provider "aws" { alias = "ap_southeast_2" region = "ap-southeast-2" }

# Example: instantiate the stacks you need (provider aliases must be static in Terraform).
module "eu" {
  source    = "./modules/region-stack"
  count     = contains(keys(var.stacks), "eu") ? 1 : 0
  providers = { aws = aws.eu_west_1 }
  name      = "lending-eu"
  stack     = var.stacks["eu"]
  image_tag = var.image_tag
  ecr_repo_prefix = var.ecr_repo_prefix
  alert_email     = var.alert_email
  b2_bucket_documents     = var.b2_bucket_documents
  b2_bucket_audit_archive = var.b2_bucket_audit_archive
  b2_endpoint             = var.b2_endpoint
}
module "na" {
  source    = "./modules/region-stack"
  count     = contains(keys(var.stacks), "na") ? 1 : 0
  providers = { aws = aws.us_east_1 }
  name      = "lending-na"
  stack     = var.stacks["na"]
  image_tag = var.image_tag
  ecr_repo_prefix = var.ecr_repo_prefix
  alert_email     = var.alert_email
  b2_bucket_documents     = var.b2_bucket_documents
  b2_bucket_audit_archive = var.b2_bucket_audit_archive
  b2_endpoint             = var.b2_endpoint
}
module "apac" {
  source    = "./modules/region-stack"
  count     = contains(keys(var.stacks), "apac") ? 1 : 0
  providers = { aws = aws.ap_southeast_2 }
  name      = "lending-apac"
  stack     = var.stacks["apac"]
  image_tag = var.image_tag
  ecr_repo_prefix = var.ecr_repo_prefix
  alert_email     = var.alert_email
  b2_bucket_documents     = var.b2_bucket_documents
  b2_bucket_audit_archive = var.b2_bucket_audit_archive
  b2_endpoint             = var.b2_endpoint
}
