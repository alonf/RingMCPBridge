// The core's Blob storage (T030; R12, DO6): for media (iteration 003) and the write-once audit copy
// (iteration 004). Event media uses the private media container and the core's managed identity.

@description('The Azure region.')
param location string

@description('The account name: 3 to 24 lowercase letters and digits, globally unique.')
param name string

@description('The core identity\'s principal id, which reads and writes blobs.')
param contributorPrincipalId string

@description('The role definition id of Storage Blob Data Contributor, looked up by name at deploy time.')
param blobDataContributorRoleId string

resource account 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: name
  location: location
  kind: 'StorageV2'
  sku: {
    name: 'Standard_LRS'
  }
  properties: {
    accessTier: 'Hot'
    allowBlobPublicAccess: false
    allowSharedKeyAccess: false
    defaultToOAuthAuthentication: true
    minimumTlsVersion: 'TLS1_2'
    supportsHttpsTrafficOnly: true
    publicNetworkAccess: 'Enabled'
  }
}

resource blobs 'Microsoft.Storage/storageAccounts/blobServices@2023-05-01' existing = {
  parent: account
  name: 'default'
}

resource media 'Microsoft.Storage/storageAccounts/blobServices/containers@2023-05-01' = {
  parent: blobs
  name: 'media'
  properties: { publicAccess: 'None' }
}

resource blobDataContributor 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(account.id, contributorPrincipalId, blobDataContributorRoleId)
  scope: account
  properties: {
    principalId: contributorPrincipalId
    principalType: 'ServicePrincipal'
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', blobDataContributorRoleId)
  }
}

@description('The account\'s name.')
output accountName string = account.name

var retention = [
  { name: 'audit-90d', days: 90 }
  { name: 'audit-1y', days: 365 }
]

resource auditContainers 'Microsoft.Storage/storageAccounts/blobServices/containers@2023-05-01' = [for item in retention: {
  parent: blobs
  name: item.name
  properties: { publicAccess: 'None' }
}]

// Pilot policies are deliberately unlocked. Only protected appends are allowed during retention.
resource policies 'Microsoft.Storage/storageAccounts/blobServices/containers/immutabilityPolicies@2023-05-01' = [for (item, i) in retention: {
  parent: auditContainers[i]
  name: 'default'
  properties: {
    allowProtectedAppendWrites: true
    immutabilityPeriodSinceCreationInDays: item.days
  }
}]

resource lifecycle 'Microsoft.Storage/storageAccounts/managementPolicies@2023-05-01' = {
  parent: account
  name: 'default'
  properties: {
    policy: {
      rules: [for item in retention: {
        name: 'expire-${item.name}'
        enabled: true
        type: 'Lifecycle'
        definition: {
          filters: {
            blobTypes: ['appendBlob']
            prefixMatch: ['${item.name}/']
          }
          actions: {
            baseBlob: {
              delete: { daysAfterModificationGreaterThan: item.days }
            }
          }
        }
      }]
    }
  }
}
