import { SaaInstanceLifecycleBody } from './saaInstanceLifecycle'
import { SaaDatabaseCopiesBody } from './saaDatabaseCopies'
import { SaaDnsRoutingChoiceBody } from './saaDnsRoutingChoice'
import { SaaS3EncryptionChoiceBody } from './saaS3EncryptionChoice'
import { SaaDataTransferChoiceBody } from './saaDataTransferChoice'
import { HybridResiliencyBody } from './hybridResiliency'
import { IamCrossAccountBody } from './iamCrossAccount'
import { SaaPermissionLayersBody } from './saaPermissionLayers'
import { KmsEnvelopeBody } from './kmsEnvelope'
import { MultiAzWebBody } from './multiAzWeb'
import { StorageTypesBody } from './storageTypes'
import { AutoScalingTargetTrackingBody } from './autoScalingTargetTracking'
import { CacheAndReplicasBody } from './cacheAndReplicas'
import { CloudfrontEdgeBody } from './cloudfrontEdge'
import { StreamingIngestionBody } from './streamingIngestion'
import { Ec2PurchaseOptionsBody } from './ec2PurchaseOptions'
import { DynamoCapacityModesBody } from './dynamoCapacityModes'
import { EndpointVsNatBody } from './endpointVsNat'
import { VpcPublicPrivateBody } from './vpcPublicPrivate'
import { SqsDecouplingBody } from './sqsDecoupling'
import { S3StorageLifecycleBody } from './s3StorageLifecycle'
import { ClfRegionsAzsBody } from './clfRegionsAzs'
import { ClfSharedResponsibilityBody } from './clfSharedResponsibility'
import { ClfContainersVsVmsBody } from './clfContainersVsVms'
import { ClfIdentityAccessBody } from './clfIdentityAccess'
import { ClfDefenseLayersBody } from './clfDefenseLayers'
import { ClfDataProtectionBody } from './clfDataProtection'
import { ClfDetectRespondBody } from './clfDetectRespond'
import { ClfVpcFiltersBody } from './clfVpcFilters'
import { ClfHybridConnectivityBody } from './clfHybridConnectivity'
import { ClfVpcLinksBody } from './clfVpcLinks'
import { ClfGlobalTrafficBody } from './clfGlobalTraffic'
import { ClfComputeOptionsBody } from './clfComputeOptions'
import { ClfInstanceFamiliesBody } from './clfInstanceFamilies'
import { ClfLambdaFlowBody } from './clfLambdaFlow'
import { ClfEbsInstanceStoreBody } from './clfEbsInstanceStore'
import { ClfMigrationStrategiesBody } from './clfMigrationStrategies'
import { ClfWaPillarsBody } from './clfWaPillars'
import { ClfAiLayersBody } from './clfAiLayers'
import { ClfAnalyticsPipelineBody } from './clfAnalyticsPipeline'
import { ClfAiPickServiceBody } from './clfAiPickService'
import { ClfMigrationToolsBody } from './clfMigrationTools'
import { ClfDatabaseMigrationBody } from './clfDatabaseMigration'
import { ClfStorageGatewayBody } from './clfStorageGateway'
import { ClfStorageTypesBody } from './clfStorageTypes'
import { ClfS3LifecycleBody } from './clfS3Lifecycle'
import { ClfDbChooseTypeBody } from './clfDbChooseType'
import { ClfDbStandbyVsReplicaBody } from './clfDbStandbyVsReplica'
import { ClfElbTypesBody } from './clfElbTypes'
import { ClfQueueTopicBusBody } from './clfQueueTopicBus'
import { ClfWatchAuditBody } from './clfWatchAudit'
import { ClfAccountGovernanceBody } from './clfAccountGovernance'
import { ClfCostToolsBody } from './clfCostTools'
import { ClfSupportHelpBody } from './clfSupportHelp'
import { SaaServerlessWebAppBody } from './saaServerlessWebApp'
import { SaaLogDeliveryChoiceBody } from './saaLogDeliveryChoice'
import { SaaDrStrategiesBody } from './saaDrStrategies'
import { SaaServerMoveChoiceBody } from './saaServerMoveChoice'
import type { DiagramDef } from './types'

/// Diagram ids that lessons may list. Unknown ids are ignored, so an older app never breaks on a newer pack.
export const diagramRegistry: Record<string, DiagramDef> = {
  'clf-regions-azs': {
    title: 'AWS Regions and Availability Zones',
    description:
      'Each AWS Region is a separate geographic area with at least three Availability Zones. Each zone is one or more data centers with its own power and network. Designing an application to run across zones helps it keep running if one zone fails.',
    viewBox: '0 0 640 290',
    Body: ClfRegionsAzsBody,
  },
  'clf-shared-responsibility': {
    title: 'Shared responsibility: security of the cloud and in the cloud',
    description:
      'AWS is responsible for security of the cloud, including data center buildings, hardware and the global network. The customer is responsible for security in the cloud, including its data, who can access it, the operating system on EC2, and the firewall rules and application it runs.',
    viewBox: '0 0 640 275',
    Body: ClfSharedResponsibilityBody,
  },
  'clf-containers-vs-vms': {
    title: 'Containers compared with virtual machines',
    description:
      'A virtual machine runs a full guest operating system on a hypervisor, so each machine carries its own OS copy. A container runs on a shared host operating system through a container engine and packages only the resources one application needs.',
    viewBox: '0 0 640 290',
    Body: ClfContainersVsVmsBody,
  },
  'vpc-public-private': {
    title: 'Public and private subnets with a NAT gateway',
    description:
      'Internet traffic enters through the internet gateway to a load balancer in the public subnet, which forwards it to EC2 instances in the private subnet. The private instances start outbound connections through a NAT gateway in the public subnet, so the internet cannot start connections to them. Simplified: one Availability Zone is shown, while real designs use a NAT gateway and load balancer subnet in each of at least two.',
    viewBox: '0 0 640 365',
    Body: VpcPublicPrivateBody,
  },
  'sqs-decoupling': {
    title: 'Decoupling a web tier from workers with SQS',
    description:
      'The web tier sends messages to an SQS queue instead of calling the workers directly. Workers pull messages from the queue and process them at their own pace, so a traffic spike builds up in the queue rather than overloading them. Auto Scaling can add workers as the queue backlog per instance grows.',
    viewBox: '0 0 640 215',
    Body: SqsDecouplingBody,
  },
  's3-storage-lifecycle': {
    title: 'S3 storage classes and lifecycle transitions',
    description:
      'A lifecycle rule can move objects from S3 Standard to S3 Standard-IA and then to the Glacier archive classes as they age. Each step down lowers the storage price per GB but usually makes retrieval slower and adds per-GB retrieval fees, though Glacier Flexible Retrieval Bulk retrievals are free. A lifecycle rule cannot move objects back up the chain. This is simplified: S3 has more classes, such as Intelligent-Tiering and Glacier Instant Retrieval.',
    viewBox: '0 0 640 215',
    Body: S3StorageLifecycleBody,
  },
  'saa-permission-layers': {
    title: 'How AWS decides if a request is allowed',
    description:
      'A simplified view for one account. An explicit deny in any policy ends the request. Service control policies, resource control policies and permissions boundaries limit what is possible without granting anything. An identity-based or resource-based policy must still allow the action, and some resource-based grants in the same account are not limited by a boundary.',
    viewBox: '0 0 640 345',
    Body: SaaPermissionLayersBody,
  },
  'iam-cross-account-role': {
    title: 'Cross-account access with an IAM role',
    description:
      'A user or role in Account A calls sts:AssumeRole for a role in Account B. It works only if Account A allows the call in an identity policy and the role trust policy in Account B trusts Account A. STS returns temporary credentials, and the caller then acts with the role permissions on Account B resources.',
    viewBox: '0 0 640 310',
    Body: IamCrossAccountBody,
  },
  'kms-envelope-encryption': {
    title: 'Envelope encryption with AWS KMS',
    description:
      'The application asks KMS for a data key and receives it twice: in plaintext and encrypted under a symmetric KMS key. The application encrypts the data locally with the plaintext key, discards that key, and stores the encrypted data next to the encrypted data key. To read the data, KMS decrypts the data key and the application decrypts the data.',
    viewBox: '0 0 640 280',
    Body: KmsEnvelopeBody,
  },
  'multi-az-web-tier': {
    title: 'A highly available web tier across two Availability Zones',
    description:
      'A load balancer spreads requests across web servers in an Auto Scaling group that spans two Availability Zones. The RDS primary replicates synchronously to a standby in the other zone, and RDS fails over to the standby automatically, after a short interruption, if the primary or its zone fails. Simplified: all web servers use the primary, and a Multi-AZ standby does not serve reads in this setup.',
    viewBox: '0 0 640 305',
    Body: MultiAzWebBody,
  },
  'storage-types': {
    title: 'Block, file and object storage compared',
    description:
      'Block storage (EBS) is a volume attached to an instance in one Availability Zone. File storage (EFS) is a shared file system that many instances across zones mount. Object storage (S3) is reached through an API and needs no capacity planning. EBS Multi-Attach is the exception for sharing a volume: io1 and io2 volumes (io2 only on Windows), up to 16 Nitro instances, one zone. Regional EFS file systems span zones.',
    viewBox: '0 0 640 220',
    Body: StorageTypesBody,
  },
  'auto-scaling-target-tracking': {
    title: 'Auto Scaling with a target tracking policy',
    description:
      'Amazon EC2 sends metrics for the instances in an Auto Scaling group to CloudWatch. A target tracking policy keeps a chosen metric, such as average CPU utilization, near a target value by adding instances when it rises above the target and removing them when it falls below. Auto Scaling creates and manages the CloudWatch alarms for the policy, so you do not create them. A load balancer spreads traffic across the instances.',
    viewBox: '0 0 640 220',
    Body: AutoScalingTargetTrackingBody,
  },
  'cache-and-read-replicas': {
    title: 'Speeding up reads with a cache and read replicas',
    description:
      'The application checks an ElastiCache cache first, which answers hot reads from memory. On a miss, reads go to read replicas, which scale read traffic. All writes go to the primary database, which replicates to the replicas asynchronously, so replicas can lag slightly. A cache can also hold stale data until entries expire.',
    viewBox: '0 0 640 250',
    Body: CacheAndReplicasBody,
  },
  'cloudfront-edge-caching': {
    title: 'How CloudFront caches content at the edge',
    description:
      'A user request is routed to a nearby CloudFront edge location. On a cache hit the edge returns its cached copy immediately. On a cache miss the edge requests the object from the origin, often through a regional edge cache, where the origin can be an S3 bucket or a load balancer. CloudFront caches the response and returns it, so later users get it from the edge.',
    viewBox: '0 0 640 260',
    Body: CloudfrontEdgeBody,
  },
  'streaming-ingestion-pipeline': {
    title: 'A streaming ingestion pipeline into a data lake',
    description:
      'Producers such as applications and devices write records to Kinesis Data Streams. Custom consumers such as Lambda functions can process the stream, and Amazon Data Firehose can load it into Amazon S3 without custom code, in near real time. Athena then queries the data in S3 with SQL.',
    viewBox: '0 0 640 205',
    Body: StreamingIngestionBody,
  },
  'ec2-purchase-options': {
    title: 'Matching EC2 purchase options to the workload',
    description:
      'Cover a steady, always-on baseline with a Savings Plan or Reserved Instances in exchange for a one or three year commitment (AWS recommends Savings Plans over Reserved Instances). Use On-Demand for spiky or unpredictable demand with no commitment. Use Spot Instances for fault-tolerant, flexible work that can handle interruption, such as batch jobs.',
    viewBox: '0 0 640 270',
    Body: Ec2PurchaseOptionsBody,
  },
  'dynamodb-capacity-modes': {
    title: 'DynamoDB provisioned and on-demand capacity modes',
    description:
      'In provisioned mode you set read and write capacity, which can be cheaper for steady, predictable traffic when the capacity is well used, and can use auto scaling. In on-demand mode you pay per request and plan no capacity, which suits spiky or unknown traffic.',
    viewBox: '0 0 640 185',
    Body: DynamoCapacityModesBody,
  },
  'gateway-endpoint-vs-nat': {
    title: 'Reaching S3 from a private subnet: gateway endpoint or NAT gateway',
    description:
      'An instance in a private subnet can reach S3 through a NAT gateway and internet gateway, which adds an hourly charge and per-GB data processing charges. A gateway endpoint for S3 or DynamoDB lets the instance reach the service without a NAT gateway or internet gateway, and has no additional charge.',
    viewBox: '0 0 640 250',
    Body: EndpointVsNatBody,
  },
  'clf-identity-access': {
    title: 'Who gets access, and how',
    description:
      'Staff sign in through IAM Identity Center and receive temporary credentials through an IAM role. Code on EC2 or Lambda also uses a role. IAM users have long-term credentials and can be put in groups to share permissions. Policies attached to identities or resources decide what is allowed: access is denied by default, and an explicit deny overrides any allow.',
    viewBox: '0 0 640 295',
    Body: ClfIdentityAccessBody,
  },
  'clf-defense-layers': {
    title: 'Layers that protect a web application',
    description:
      'AWS Shield Standard automatically protects against the most common network and transport layer DDoS attacks at no extra charge. AWS WAF checks HTTP and HTTPS requests against rules. A security group is a stateful virtual firewall that only has allow rules. Simplified: WAF is attached to a resource such as CloudFront or an Application Load Balancer, so these are layers rather than separate servers.',
    viewBox: '0 0 640 180',
    Body: ClfDefenseLayersBody,
  },
  'clf-data-protection': {
    title: 'Protecting data in transit and at rest',
    description:
      'TLS protects data while it moves, and AWS Certificate Manager provides certificates for services such as load balancers. Stored data is protected by encryption at rest, with keys that AWS KMS can create and control. Simplified: some services encrypt with their own keys by default.',
    viewBox: '0 0 640 250',
    Body: ClfDataProtectionBody,
  },
  'clf-detect-respond': {
    title: 'Detecting and investigating security problems',
    description:
      'GuardDuty detects threats, Inspector finds software vulnerabilities and unintended network exposure, and Macie finds sensitive data in Amazon S3. Security Hub brings their findings together. Detective helps investigate findings such as those from GuardDuty to find the root cause. Security Hub CSPM is a separate product that checks against security standards.',
    viewBox: '0 0 640 235',
    Body: ClfDetectRespondBody,
  },
  'clf-vpc-filters': {
    title: 'Inside a VPC: subnets, gateways and traffic filters',
    description:
      'A public subnet has a route to an internet gateway and a private subnet does not. A NAT gateway in the public subnet lets private instances start connections to the internet, while the internet cannot start connections to them. A network ACL filters at the subnet level and is stateless, with allow and deny rules. A security group filters at the resource level and is stateful, with allow rules only.',
    viewBox: '0 0 640 315',
    Body: ClfVpcFiltersBody,
  },
  'clf-hybrid-connectivity': {
    title: 'Ways to reach a VPC from outside AWS',
    description:
      'Site-to-Site VPN joins a data center or office network to a VPC with encrypted tunnels, usually over the internet. Direct Connect is a dedicated private link from your network to AWS. Client VPN lets individual remote users connect from any location with a VPN client. Simplified: Direct Connect runs through a Direct Connect location, and its traffic is not encrypted by default.',
    viewBox: '0 0 640 265',
    Body: ClfHybridConnectivityBody,
  },
  'clf-vpc-links': {
    title: 'Peering, Transit Gateway and PrivateLink',
    description:
      'VPC peering connects two VPCs directly and is not transitive. A transit gateway is a central hub that connects many VPCs and on-premises networks. PrivateLink gives a VPC private access to a service through an endpoint with private IP addresses in your subnets.',
    viewBox: '0 0 640 280',
    Body: ClfVpcLinksBody,
  },
  'clf-global-traffic': {
    title: 'Route 53, CloudFront and Global Accelerator',
    description:
      'Route 53 is the DNS service: it answers name lookups, and its routing policy decides which answer a user gets. CloudFront is a content delivery network that caches content at edge locations close to users. Global Accelerator gives an application static IP addresses and carries traffic over the AWS network to healthy endpoints.',
    viewBox: '0 0 640 275',
    Body: ClfGlobalTrafficBody,
  },
  'clf-compute-options': {
    title: 'Servers, containers or functions',
    description:
      'With Amazon EC2 you launch virtual servers and manage the guest operating system and software. With containers on AWS Fargate you package the application and set its CPU and memory, with no servers to manage. With AWS Lambda you bring code that runs in response to events. Simplified: containers can also run on EC2 instances that you manage.',
    viewBox: '0 0 640 270',
    Body: ClfComputeOptionsBody,
  },
  'clf-instance-families': {
    title: 'EC2 instance type categories',
    description:
      'General purpose balances compute, memory and networking. Compute optimized suits work bound by the processor, memory optimized suits large data sets in memory, and storage optimized suits heavy reading and writing on local storage. Accelerated computing adds hardware accelerators, and HPC optimized runs high-performance computing at scale.',
    viewBox: '0 0 640 315',
    Body: ClfInstanceFamiliesBody,
  },
  'clf-lambda-flow': {
    title: 'How an event starts a Lambda function',
    description:
      'An event source such as Amazon S3 is connected to a function by a trigger; a file upload is one such event. The function receives the event data and runs your code in the chosen runtime. By default, Lambda charges by the number of requests and by how long the code runs.',
    viewBox: '0 0 640 180',
    Body: ClfLambdaFlowBody,
  },
  'clf-ebs-instance-store': {
    title: 'Instance store, EBS volumes and snapshots',
    description:
      'An instance store is temporary block storage on the host computer of an EC2 instance, and its data is lost when the instance is stopped or terminated. An EBS volume is block storage in one Availability Zone that persists independently of the instance. A snapshot is a point-in-time backup of a volume, stored in Amazon S3, and can create a new volume in another Availability Zone of the Region.',
    viewBox: '0 0 640 265',
    Body: ClfEbsInstanceStoreBody,
  },
  'clf-watch-audit': {
    title: 'CloudWatch, CloudTrail and AWS Config',
    description:
      'Amazon CloudWatch answers how resources perform, with metrics, logs and alarms. AWS CloudTrail answers who did what and when, with event history and trails. AWS Config answers how a resource was set up, with its history and rules, which evaluate but do not block changes.',
    viewBox: '0 0 640 260',
    Body: ClfWatchAuditBody,
  },
  'clf-account-governance': {
    title: 'Governing many accounts',
    description:
      'AWS Control Tower sets up and governs a multi-account environment on top of AWS Organizations. A service control policy is a ceiling on permissions for an organizational unit and its member accounts; it grants nothing and does not restrict the management account, which pays the charges.',
    viewBox: '0 0 640 270',
    Body: ClfAccountGovernanceBody,
  },
  'clf-cost-tools': {
    title: 'Cost tools and consolidated billing',
    description:
      'AWS Pricing Calculator estimates before building, AWS Budgets alerts while spending, and AWS Cost Explorer analyzes and forecasts. Consolidated billing gives one payer and adds up usage for volume pricing tiers.',
    viewBox: '0 0 640 230',
    Body: ClfCostToolsBody,
  },
  'clf-support-help': {
    title: 'Support plans and other help',
    description:
      'The current plans are Basic without technical cases, Business Support+ with round-the-clock engineers, Enterprise with a designated Technical Account Manager and Unified Operations with specialist engineers. Other help: AWS re:Post, AWS Partners, AWS Marketplace and AWS Professional Services.',
    viewBox: '0 0 640 210',
    Body: ClfSupportHelpBody,
  },
  'clf-storage-gateway': {
    title: 'AWS Storage Gateway types',
    description:
      'S3 File Gateway offers NFS and SMB file shares and stores the files as objects in Amazon S3. Volume Gateway offers iSCSI block volumes that can be backed up as EBS snapshots. Tape Gateway offers virtual tapes to backup software and keeps them in Amazon S3, with archive tiers for long-term storage. Simplified: FSx File Gateway, which is closed to new customers, is not shown.',
    viewBox: '0 0 640 265',
    Body: ClfStorageGatewayBody,
  },
  'clf-storage-types': {
    title: 'Block, file and object storage compared',
    description:
      'Block storage (EBS) is a volume attached to an instance; a standard volume lives in one Availability Zone. File storage (EFS) is a shared file system that many instances across zones mount. Object storage (S3) is reached through an API and needs no capacity planning. EBS Multi-Attach is the exception for sharing a volume: io1, io2 or io2a volumes (not io1 on Windows), up to 16 Nitro instances, one zone. Regional EFS file systems span zones.',
    viewBox: '0 0 640 220',
    Body: ClfStorageTypesBody,
  },
  'clf-s3-lifecycle': {
    title: 'S3 storage classes and lifecycle transitions',
    description:
      'A lifecycle rule can move objects from S3 Standard to S3 Standard-IA and then to the Glacier archive classes as they age. Each step down lowers the storage price per GB but usually makes retrieval slower and adds per-GB retrieval fees, though Glacier Flexible Retrieval Bulk retrievals are free. A lifecycle rule cannot move objects back up the chain. This is simplified: S3 has more classes, such as Intelligent-Tiering and Glacier Instant Retrieval.',
    viewBox: '0 0 640 215',
    Body: ClfS3LifecycleBody,
  },
  'clf-db-choose-type': {
    title: 'Choosing a database type',
    description:
      'Related tables queried with SQL point to Amazon RDS or Amazon Aurora. Items found by key with no servers to manage point to Amazon DynamoDB. An existing MongoDB application points to Amazon DocumentDB. Highly connected data points to Amazon Neptune. Simplified: AWS offers further database services.',
    viewBox: '0 0 640 260',
    Body: ClfDbChooseTypeBody,
  },
  'clf-db-standby-vs-replica': {
    title: 'Multi-AZ standby compared with a read replica',
    description:
      'In an RDS Multi-AZ DB instance deployment the primary copies data synchronously to one standby in another Availability Zone, which takes over on failure and serves no reads. A read replica is updated asynchronously, answers read queries and can lag. A Multi-AZ DB cluster deployment is different: its two standbys can serve reads.',
    viewBox: '0 0 640 250',
    Body: ClfDbStandbyVsReplicaBody,
  },
  'clf-elb-types': {
    title: 'Three load balancer types',
    description:
      'An Application Load Balancer works at layer 7 and routes web requests by their content, such as URL path or host name. A Network Load Balancer works at layer 4 with TCP, UDP and TLS, and has a static IP address per enabled Availability Zone. A Gateway Load Balancer works at layer 3 and sends traffic through third-party virtual appliances such as firewalls. The Classic Load Balancer is the previous generation.',
    viewBox: '0 0 640 270',
    Body: ClfElbTypesBody,
  },
  'clf-queue-topic-bus': {
    title: 'Queue, topic and event bus',
    description:
      'Consumers pull messages from an SQS queue, which keeps each one until it is processed or its retention period ends. An SNS topic pushes each published message to the subscribers whose filter policies allow it, and a subscribed queue can hold a copy. On the EventBridge default or Classic event bus, rules match incoming events and route them to targets.',
    viewBox: '0 0 640 270',
    Body: ClfQueueTopicBusBody,
  },
  'clf-migration-strategies': {
    title: 'The seven migration strategies',
    description:
      'Retire switches an application off and retain leaves it for now. Rehost moves it unchanged, and relocate moves it to the same platform in a new place. Repurchase swaps it for another product. Replatform moves it and optimizes it, and refactor redesigns it.',
    viewBox: '0 0 640 265',
    Body: ClfMigrationStrategiesBody,
  },
  'clf-migration-tools': {
    title: 'Which tool moves what',
    description:
      'AWS Transform MGN moves servers to Amazon EC2. AWS DMS moves database data into a database in AWS. AWS DataSync copies files and objects into AWS storage. Transfer Family lets partner clients upload to S3 or EFS. AWS Data Transfer Terminal, for Enterprise Support customers, takes uploads from your own devices.',
    viewBox: '0 0 640 275',
    Body: ClfMigrationToolsBody,
  },
  'clf-database-migration': {
    title: 'Moving a database while it stays in use',
    description:
      'If the target uses a different engine, the schema and code are converted first. A full load copies existing data from the source database, which stays in use, to the target in AWS, and change data capture (CDC) replicates later changes until you switch over.',
    viewBox: '0 0 640 180',
    Body: ClfDatabaseMigrationBody,
  },
  'clf-wa-pillars': {
    title: 'Six pillars and their goals',
    description:
      'Operational excellence is about running, observing and improving workloads; security about protecting data and systems; reliability about working correctly and recovering; performance efficiency about using resources that fit the need; cost optimization about value at the lowest price; sustainability about lowering environmental impact. Pillars are traded off by business need, though security and operational excellence generally are not.',
    viewBox: '0 0 640 225',
    Body: ClfWaPillarsBody,
  },
  'clf-ai-layers': {
    title: 'How much of the AI you build yourself',
    description:
      'Ready-made AI services are pretrained for one task. Amazon Bedrock gives API access to foundation models for generative AI applications, with no servers to manage. SageMaker AI and machine learning frameworks are for building, training and hosting your own or customized models, with more control, skill and work.',
    viewBox: '0 0 640 270',
    Body: ClfAiLayersBody,
  },
  'clf-analytics-pipeline': {
    title: 'An analytics pipeline on AWS',
    description:
      'Records are ingested with Kinesis Data Streams or Amazon Data Firehose, stored in an Amazon S3 data lake, processed with AWS Glue or Amazon EMR, queried with Athena on S3 or in the Redshift warehouse, and shown in Quick Sight dashboards.',
    viewBox: '0 0 640 340',
    Body: ClfAnalyticsPipelineBody,
  },
  'clf-ai-pick-service': {
    title: 'From need to AI service',
    description:
      'Transcribe turns audio into text, Polly turns text into audio, Translate changes its language, Lex runs a chatbot, Rekognition checks photos and video, Textract reads scanned forms, Comprehend finds the meaning of text and Personalize suggests products.',
    viewBox: '0 0 640 255',
    Body: ClfAiPickServiceBody,
  },
  'saa-hybrid-resiliency': {
    title: 'Direct Connect resiliency with a VPN backup',
    description:
      'A data center reaches AWS through Direct Connect connections at two separate locations. A Site-to-Site VPN over the internet can be configured as a backup path. AWS calls one connection at each of multiple locations high resiliency, and at least two connections on separate devices at each of two or more locations maximum resiliency.',
    viewBox: '0 0 640 362',
    Body: HybridResiliencyBody,
  },
  'saa-instance-lifecycle': {
    title: 'The life of an instance in an Auto Scaling group',
    description:
      'An instance is launched from a launch template, or taken from an optional warm pool of prepared instances. A launch lifecycle hook can hold it until setup finishes; only then is it registered with the load balancer and put in service. When the group removes it, a termination lifecycle hook can pause it so that logs or data are saved before it is terminated.',
    viewBox: '0 0 640 290',
    Body: SaaInstanceLifecycleBody,
  },
  'saa-database-copies': {
    title: 'Four ways to keep another copy of a relational database',
    description:
      'A Multi-AZ DB instance deployment copies synchronously to one standby that serves no reads. A Multi-AZ DB cluster has a writer and two readable standbys in three zones with semisynchronous replication. A read replica is updated asynchronously, can be in another Region and can be promoted. Aurora Global Database replicates from one primary Region to read-only secondary Regions, typically with under a second of lag.',
    viewBox: '0 0 640 390',
    Body: SaaDatabaseCopiesBody,
  },
  'saa-dns-routing-choice': {
    title: 'Choosing a Route 53 routing policy',
    description:
      'Seven needs are matched to routing policies: a standby used only after failure to failover; shares by percentage to weighted; the fastest Region to latency; a rule by country or continent to geolocation; distance with an adjustable area to geoproximity with bias; known client address ranges to IP-based; and several healthy answers to multivalue answer.',
    viewBox: '0 0 640 340',
    Body: SaaDnsRoutingChoiceBody,
  },
  'saa-s3-encryption-choice': {
    title: 'Choosing how S3 data is encrypted',
    description:
      'Five needs are matched to encryption choices: nothing to manage to SSE-S3, the default; control and audit of the key to SSE-KMS; two required layers to DSSE-KMS; sending your own key with each request to SSE-C, which new buckets block until you enable it; and S3 never seeing plaintext to client-side encryption.',
    viewBox: '0 0 640 260',
    Body: SaaS3EncryptionChoiceBody,
  },
  'saa-data-transfer-choice': {
    title: 'Choosing a way to move or reach data',
    description:
      'Four jobs are matched to services: copying or re-syncing data over the network to AWS DataSync; partners sending files by SFTP or FTPS to AWS Transfer Family; on-site applications keeping NFS, SMB or iSCSI access to AWS Storage Gateway; and static data on a line that is too slow to AWS Data Transfer Terminal, which needs Enterprise Support or approval from AWS Support.',
    viewBox: '0 0 640 250',
    Body: SaaDataTransferChoiceBody,
  },
  'saa-log-delivery-choice': {
    title: 'Getting value out of CloudWatch Logs',
    description:
      'Four needs are matched to features: a number to alarm on to a metric filter, which counts only newly arriving data; lines delivered elsewhere within moments to a subscription filter; a batch copy where delay is fine to an export to S3; and searching stored logs on demand to Logs Insights.',
    viewBox: '0 0 640 210',
    Body: SaaLogDeliveryChoiceBody,
  },
  'saa-serverless-web-app': {
    title: 'A serverless web application',
    description:
      'The browser loads static pages from Amazon S3 through CloudFront, signs in with a Cognito user pool that issues tokens, and calls API Gateway. API Gateway invokes a Lambda function, which reads and writes a DynamoDB table. Large uploads go straight to S3 with a presigned URL.',
    viewBox: '0 0 640 275',
    Body: SaaServerlessWebAppBody,
  },
  'saa-dr-strategies': {
    title: 'Four recovery strategies',
    description:
      'Four strategies from cheapest to dearest: backup and restore keeps only backups in the second Region, with recovery points of hours and recovery within 24 hours; pilot light keeps live data with servers off, with minutes of loss and tens of minutes to recover; warm standby runs a small working copy, with seconds of loss and minutes to recover; multi-site active/active serves from every Region with near zero loss and downtime.',
    viewBox: '0 0 640 230',
    Body: SaaDrStrategiesBody,
  },
  'saa-server-move-choice': {
    title: 'Moving or protecting servers',
    description:
      'Four needs are matched to services: moving servers for good to AWS Transform MGN; staying put but recovering in AWS to Elastic Disaster Recovery; turning one image file into an AMI to VM Import/Export; and keeping VMware tools to Elastic VMware Service.',
    viewBox: '0 0 640 210',
    Body: SaaServerMoveChoiceBody,
  },
}
