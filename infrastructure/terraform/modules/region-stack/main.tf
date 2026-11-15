terraform { required_providers { aws = { source = "hashicorp/aws" }
    random = { source = "hashicorp/random" } } }
data "aws_availability_zones" "az" { state = "available" }
locals { azs = slice(data.aws_availability_zones.az.names, 0, 3) }

############################ network: private subnets for everything stateful ############################
resource "aws_vpc" "this" { cidr_block = var.vpc_cidr  enable_dns_hostnames = true  tags = { Name = var.name } }
resource "aws_subnet" "public"  { count = 3  vpc_id = aws_vpc.this.id  cidr_block = cidrsubnet(var.vpc_cidr, 4, count.index)      availability_zone = local.azs[count.index]  map_public_ip_on_launch = false }
resource "aws_subnet" "private" { count = 3  vpc_id = aws_vpc.this.id  cidr_block = cidrsubnet(var.vpc_cidr, 4, count.index + 4)  availability_zone = local.azs[count.index] }
resource "aws_subnet" "data"    { count = 3  vpc_id = aws_vpc.this.id  cidr_block = cidrsubnet(var.vpc_cidr, 4, count.index + 8)  availability_zone = local.azs[count.index] }
resource "aws_internet_gateway" "igw" { vpc_id = aws_vpc.this.id }
resource "aws_eip" "nat" { count = 3  domain = "vpc" }
resource "aws_nat_gateway" "nat" { count = 3  allocation_id = aws_eip.nat[count.index].id  subnet_id = aws_subnet.public[count.index].id }
resource "aws_route_table" "public" { vpc_id = aws_vpc.this.id  route { cidr_block = "0.0.0.0/0" gateway_id = aws_internet_gateway.igw.id } }
resource "aws_route_table_association" "public" { count = 3  subnet_id = aws_subnet.public[count.index].id  route_table_id = aws_route_table.public.id }
resource "aws_route_table" "private" { count = 3  vpc_id = aws_vpc.this.id  route { cidr_block = "0.0.0.0/0" nat_gateway_id = aws_nat_gateway.nat[count.index].id } }
resource "aws_route_table_association" "private" { count = 3  subnet_id = aws_subnet.private[count.index].id  route_table_id = aws_route_table.private[count.index].id }
# data subnets have NO route to the internet at all
resource "aws_db_subnet_group" "data" { name = "${var.name}-data" subnet_ids = aws_subnet.data[*].id }
resource "aws_elasticache_subnet_group" "data" { name = "${var.name}-data" subnet_ids = aws_subnet.data[*].id }

resource "aws_security_group" "alb"  { name = "${var.name}-alb"  vpc_id = aws_vpc.this.id
  ingress { from_port = 443 to_port = 443 protocol = "tcp" cidr_blocks = ["0.0.0.0/0"] }
  egress  { from_port = 0 to_port = 0 protocol = "-1" cidr_blocks = [var.vpc_cidr] } }
resource "aws_security_group" "app"  { name = "${var.name}-app"  vpc_id = aws_vpc.this.id
  ingress { from_port = 3000 to_port = 4000 protocol = "tcp" security_groups = [aws_security_group.alb.id] }
  egress  { from_port = 0 to_port = 0 protocol = "-1" cidr_blocks = ["0.0.0.0/0"] } }
resource "aws_security_group" "db"   { name = "${var.name}-db"   vpc_id = aws_vpc.this.id
  ingress { from_port = 5432 to_port = 5432 protocol = "tcp" security_groups = [aws_security_group.app.id] } }
resource "aws_security_group" "redis" { name = "${var.name}-redis" vpc_id = aws_vpc.this.id
  ingress { from_port = 6379 to_port = 6379 protocol = "tcp" security_groups = [aws_security_group.app.id] } }
resource "aws_vpc_endpoint" "s3" { vpc_id = aws_vpc.this.id  service_name = "com.amazonaws.${var.stack.region}.s3"  route_table_ids = aws_route_table.private[*].id }

############################ KMS: separate customer-managed keys per purpose, rotation on ############################
resource "aws_kms_key" "documents" { description = "${var.name} document DEK wrapping" enable_key_rotation = true deletion_window_in_days = 30 }
resource "aws_kms_key" "fields"    { description = "${var.name} field-level encryption" enable_key_rotation = true deletion_window_in_days = 30 }
resource "aws_kms_key" "vault"     { description = "${var.name} identity vault (highest protection)" enable_key_rotation = true deletion_window_in_days = 30 }
resource "aws_kms_key" "storage"   { description = "${var.name} RDS/S3/Redis at-rest" enable_key_rotation = true deletion_window_in_days = 30 }
resource "aws_kms_alias" "vault"   { name = "alias/${var.name}-vault" target_key_id = aws_kms_key.vault.key_id }

############################ databases: main + SEPARATE vault instance, Multi-AZ, PITR, encrypted ############################
resource "random_password" "main"  { length = 40 special = false }
resource "random_password" "vault" { length = 40 special = false }
resource "aws_db_instance" "main" {
  identifier = "${var.name}-main" engine = "postgres" engine_version = "16" instance_class = "db.r6g.large" allocated_storage = 100 max_allocated_storage = 1000
  db_name = "lending" username = "lending_admin" password = random_password.main.result
  multi_az = true storage_encrypted = true kms_key_id = aws_kms_key.storage.arn backup_retention_period = 35 deletion_protection = true
  db_subnet_group_name = aws_db_subnet_group.data.name vpc_security_group_ids = [aws_security_group.db.id] publicly_accessible = false
  performance_insights_enabled = true monitoring_interval = 60 enabled_cloudwatch_logs_exports = ["postgresql"] auto_minor_version_upgrade = true copy_tags_to_snapshot = true skip_final_snapshot = false final_snapshot_identifier = "${var.name}-main-final"
}
resource "aws_db_instance" "vault" {
  identifier = "${var.name}-vault" engine = "postgres" engine_version = "16" instance_class = "db.t4g.large" allocated_storage = 50
  db_name = "vault" username = "vault_admin" password = random_password.vault.result
  multi_az = true storage_encrypted = true kms_key_id = aws_kms_key.vault.arn backup_retention_period = 35 deletion_protection = true
  db_subnet_group_name = aws_db_subnet_group.data.name vpc_security_group_ids = [aws_security_group.db.id] publicly_accessible = false
  enabled_cloudwatch_logs_exports = ["postgresql"] skip_final_snapshot = false final_snapshot_identifier = "${var.name}-vault-final"
}
resource "aws_elasticache_replication_group" "redis" {
  replication_group_id = "${var.name}-redis" description = "queues, rate limits, challenges" engine = "redis" node_type = "cache.r6g.large" num_cache_clusters = 2 automatic_failover_enabled = true multi_az_enabled = true
  at_rest_encryption_enabled = true kms_key_id = aws_kms_key.storage.arn transit_encryption_enabled = true subnet_group_name = aws_elasticache_subnet_group.data.name security_group_ids = [aws_security_group.redis.id]
}

############################ object storage: private documents + WORM audit archive ############################

############################ secrets ############################
resource "aws_secretsmanager_secret" "app" { name = "${var.name}/app" kms_key_id = aws_kms_key.fields.arn }
# values (DATABASE_URL, VAULT_DATABASE_URL, REDIS_URL, SESSION_SECRET, BLIND_INDEX_KEY, WEBHOOK_SECRET, provider credentials) are loaded out-of-band, never in Terraform state.

############################ edge: ALB + WAF ############################
resource "aws_lb" "this" { name = var.name load_balancer_type = "application" internal = false subnets = aws_subnet.public[*].id security_groups = [aws_security_group.alb.id] drop_invalid_header_fields = true enable_deletion_protection = true }
resource "aws_wafv2_web_acl" "this" {
  name = var.name scope = "REGIONAL"
  default_action { allow {} }
  rule { name = "aws-common" priority = 1 override_action { none {} } statement { managed_rule_group_statement { name = "AWSManagedRulesCommonRuleSet" vendor_name = "AWS" } } visibility_config { cloudwatch_metrics_enabled = true metric_name = "common" sampled_requests_enabled = true } }
  rule { name = "aws-sqli" priority = 2 override_action { none {} } statement { managed_rule_group_statement { name = "AWSManagedRulesSQLiRuleSet" vendor_name = "AWS" } } visibility_config { cloudwatch_metrics_enabled = true metric_name = "sqli" sampled_requests_enabled = true } }
  rule { name = "rate" priority = 3 action { block {} } statement { rate_based_statement { limit = 2000 aggregate_key_type = "IP" } } visibility_config { cloudwatch_metrics_enabled = true metric_name = "rate" sampled_requests_enabled = true } }
  visibility_config { cloudwatch_metrics_enabled = true metric_name = var.name sampled_requests_enabled = true }
}
resource "aws_wafv2_web_acl_association" "this" { resource_arn = aws_lb.this.arn web_acl_arn = aws_wafv2_web_acl.this.arn }

############################ compute: ECS Fargate — api, worker, three web apps ############################
resource "aws_ecs_cluster" "this" { name = var.name setting { name = "containerInsights" value = "enabled" } }
resource "aws_cloudwatch_log_group" "app" { name = "/ecs/${var.name}" retention_in_days = 400 kms_key_id = aws_kms_key.storage.arn }
resource "aws_iam_role" "task_exec" { name = "${var.name}-exec" assume_role_policy = jsonencode({ Version = "2012-10-17", Statement = [{ Effect = "Allow", Principal = { Service = "ecs-tasks.amazonaws.com" }, Action = "sts:AssumeRole" }] }) }
resource "aws_iam_role_policy_attachment" "exec" { role = aws_iam_role.task_exec.name policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy" }
resource "aws_iam_role" "task" { name = "${var.name}-task" assume_role_policy = aws_iam_role.task_exec.assume_role_policy }
resource "aws_iam_role_policy" "task" {
  name = "least-privilege" role = aws_iam_role.task.id
  policy = jsonencode({ Version = "2012-10-17", Statement = [
    { Effect = "Allow", Action = ["kms:GenerateDataKey", "kms:Decrypt"], Resource = [aws_kms_key.documents.arn, aws_kms_key.fields.arn, aws_kms_key.vault.arn] },
    { Effect = "Allow", Action = ["secretsmanager:GetSecretValue"], Resource = aws_secretsmanager_secret.app.arn }] })
}
locals {
  # Two deployables: the API (runs the background jobs in-process, RUN_WORKER=true) and the web app (public site + /portal + /admin).
  services = {
    api = { port = 4000, cpu = 1024, mem = 2048, count = 3, cmd = ["node", "-r", "./dist/tracing.js", "dist/main.js"], image = "api" }
    web = { port = 3000, cpu = 512,  mem = 1024, count = 2, cmd = null, image = "web" }
  }
}
resource "aws_ecs_task_definition" "svc" {
  for_each = local.services
  family = "${var.name}-${each.key}" requires_compatibilities = ["FARGATE"] network_mode = "awsvpc" cpu = each.value.cpu memory = each.value.mem
  execution_role_arn = aws_iam_role.task_exec.arn task_role_arn = aws_iam_role.task.arn
  runtime_platform { cpu_architecture = "X86_64" operating_system_family = "LINUX" }
  container_definitions = jsonencode([{
    name = each.key image = "${var.ecr_repo_prefix}-${each.value.image}:${var.image_tag}" essential = true readonlyRootFilesystem = false
    command = each.value.cmd portMappings = each.value.port > 0 ? [{ containerPort = each.value.port }] : []
    environment = [{ name = "APP_ENV", value = "production" }, { name = "NODE_ENV", value = "production" }, { name = "KMS_PROVIDER", value = "aws" }, { name = "STORAGE_PROVIDER", value = "b2" }, { name = "EMAIL_PROVIDER", value = "resend" }, { name = "SMS_PROVIDER", value = "telnyx" }, { name = "PUBLIC_WEB_URL", value = "https://${var.stack.domain_public}" }, { name = "WEBAUTHN_ORIGINS", value = "https://${var.stack.domain_public}" }, { name = "RP_ID", value = var.stack.domain_public }, { name = "COOKIE_PREFIX", value = "__Host-" }, { name = "B2_BUCKET_DOCUMENTS", value = var.b2_bucket_documents }, { name = "B2_BUCKET_AUDIT_ARCHIVE", value = var.b2_bucket_audit_archive }, { name = "B2_ENDPOINT", value = var.b2_endpoint }, { name = "AWS_REGION", value = var.stack.region }, { name = "KMS_ARN_DOCUMENTS", value = aws_kms_key.documents.arn }, { name = "KMS_ARN_FIELDS", value = aws_kms_key.fields.arn }, { name = "KMS_ARN_VAULT", value = aws_kms_key.vault.arn }, { name = "ALLOW_SANDBOX_ADAPTERS", value = "false" }, { name = "MALWARE_SCAN_REQUIRED", value = "true" }]
    logConfiguration = { logDriver = "awslogs", options = { awslogs-group = aws_cloudwatch_log_group.app.name, awslogs-region = var.stack.region, awslogs-stream-prefix = each.key } }
  }])
}
# secrets injected from Secrets Manager via `secrets = [...]` in container definitions (omitted for brevity) — add DATABASE_URL, VAULT_DATABASE_URL, REDIS_URL, SESSION_SECRET, BLIND_INDEX_KEY, WEBHOOK_SECRET, B2_KEY_ID, B2_APPLICATION_KEY, RESEND_API_KEY, EMAIL_FROM, TELNYX_API_KEY, TELNYX_FROM_NUMBER, TELNYX_MESSAGING_PROFILE_ID.
resource "aws_ecs_service" "svc" {
  for_each = local.services
  name = each.key cluster = aws_ecs_cluster.this.id task_definition = aws_ecs_task_definition.svc[each.key].arn desired_count = each.value.count launch_type = "FARGATE" deployment_minimum_healthy_percent = 100 deployment_maximum_percent = 200
  deployment_circuit_breaker { enable = true rollback = true }
  network_configuration { subnets = aws_subnet.private[*].id security_groups = [aws_security_group.app.id] assign_public_ip = false }
}

############################ monitoring & alarms ############################
resource "aws_sns_topic" "alerts" { name = "${var.name}-alerts" kms_master_key_id = aws_kms_key.storage.id }
resource "aws_sns_topic_subscription" "email" { topic_arn = aws_sns_topic.alerts.arn protocol = "email" endpoint = var.alert_email }
resource "aws_cloudwatch_metric_alarm" "db_cpu" { alarm_name = "${var.name}-db-cpu" namespace = "AWS/RDS" metric_name = "CPUUtilization" dimensions = { DBInstanceIdentifier = aws_db_instance.main.identifier } statistic = "Average" period = 300 evaluation_periods = 3 threshold = 80 comparison_operator = "GreaterThanThreshold" alarm_actions = [aws_sns_topic.alerts.arn] }
resource "aws_cloudwatch_metric_alarm" "db_storage" { alarm_name = "${var.name}-db-storage" namespace = "AWS/RDS" metric_name = "FreeStorageSpace" dimensions = { DBInstanceIdentifier = aws_db_instance.main.identifier } statistic = "Minimum" period = 300 evaluation_periods = 1 threshold = 10737418240 comparison_operator = "LessThanThreshold" alarm_actions = [aws_sns_topic.alerts.arn] }
resource "aws_cloudwatch_metric_alarm" "alb_5xx" { alarm_name = "${var.name}-5xx" namespace = "AWS/ApplicationELB" metric_name = "HTTPCode_Target_5XX_Count" dimensions = { LoadBalancer = aws_lb.this.arn_suffix } statistic = "Sum" period = 300 evaluation_periods = 2 threshold = 25 comparison_operator = "GreaterThanThreshold" alarm_actions = [aws_sns_topic.alerts.arn] }
# TODO (see docs/OPERATIONS.md): ALB listeners/target groups per host, ACM certs, Route53, GuardDuty, CloudTrail (org trail → separate log-archive account), AWS Backup cross-region copy.
output "alb_dns" { value = aws_lb.this.dns_name }
