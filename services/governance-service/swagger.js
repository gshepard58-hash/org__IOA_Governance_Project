export const swaggerSpec = {
  openapi: '3.0.0',
  info: {
    title: 'Governance Service API',
    version: '1.0.0',
    description: 'Policy definitions, rules, bindings, and version history',
  },
  servers: [
    { url: 'http://localhost:3300', description: 'Direct' },
    { url: 'http://localhost:8000/api/governance', description: 'Kong Gateway' },
  ],
  tags: [
    { name: 'Health', description: 'Service health' },
    { name: 'Policies', description: 'Policy lifecycle management' },
    { name: 'Rules', description: 'Policy rule management' },
    { name: 'Bindings', description: 'Policy-entity bindings' },
  ],
  paths: {
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'Health check',
        responses: {
          200: { description: 'Service is healthy' },
          503: { description: 'Service degraded (DB unreachable)' },
        },
      },
    },
    '/policies': {
      get: {
        tags: ['Policies'],
        summary: 'List policies',
        parameters: [
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['draft', 'active', 'inactive', 'archived'] } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 20 } },
          { name: 'offset', in: 'query', schema: { type: 'integer', default: 0 } },
        ],
        responses: {
          200: {
            description: 'List of policies',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/PolicyList' } } },
          },
        },
      },
      post: {
        tags: ['Policies'],
        summary: 'Create a policy',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/PolicyInput' } } },
        },
        responses: {
          201: { description: 'Policy created', content: { 'application/json': { schema: { $ref: '#/components/schemas/Policy' } } } },
          400: { description: 'Validation error' },
          409: { description: 'Policy name already exists' },
        },
      },
    },
    '/policies/{id}': {
      get: {
        tags: ['Policies'],
        summary: 'Get a policy',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: {
          200: { description: 'Policy found', content: { 'application/json': { schema: { $ref: '#/components/schemas/Policy' } } } },
          404: { description: 'Not found' },
        },
      },
      put: {
        tags: ['Policies'],
        summary: 'Update a policy',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/PolicyInput' } } },
        },
        responses: {
          200: { description: 'Policy updated', content: { 'application/json': { schema: { $ref: '#/components/schemas/Policy' } } } },
          404: { description: 'Not found' },
        },
      },
      delete: {
        tags: ['Policies'],
        summary: 'Delete a policy',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: {
          204: { description: 'Deleted' },
          404: { description: 'Not found' },
        },
      },
    },
    '/policies/{id}/rules': {
      get: {
        tags: ['Rules'],
        summary: 'List rules for a policy',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: {
          200: { description: 'Rules list', content: { 'application/json': { schema: { $ref: '#/components/schemas/RuleList' } } } },
        },
      },
      post: {
        tags: ['Rules'],
        summary: 'Add a rule to a policy',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/RuleInput' } } },
        },
        responses: {
          201: { description: 'Rule created', content: { 'application/json': { schema: { $ref: '#/components/schemas/Rule' } } } },
          400: { description: 'Validation error' },
        },
      },
    },
    '/policies/{id}/rules/{ruleId}': {
      delete: {
        tags: ['Rules'],
        summary: 'Delete a rule',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } },
          { name: 'ruleId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } },
        ],
        responses: {
          204: { description: 'Deleted' },
          404: { description: 'Not found' },
        },
      },
    },
    '/policies/{id}/bindings': {
      get: {
        tags: ['Bindings'],
        summary: 'List bindings for a policy',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: {
          200: { description: 'Bindings list', content: { 'application/json': { schema: { $ref: '#/components/schemas/BindingList' } } } },
        },
      },
      post: {
        tags: ['Bindings'],
        summary: 'Bind a policy to an entity',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/BindingInput' } } },
        },
        responses: {
          201: { description: 'Binding created', content: { 'application/json': { schema: { $ref: '#/components/schemas/Binding' } } } },
          400: { description: 'Validation error' },
          409: { description: 'Binding already exists' },
        },
      },
    },
    '/policies/{id}/bindings/{bindingId}': {
      delete: {
        tags: ['Bindings'],
        summary: 'Delete a binding',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } },
          { name: 'bindingId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } },
        ],
        responses: {
          204: { description: 'Deleted' },
          404: { description: 'Not found' },
        },
      },
    },
  },
  components: {
    schemas: {
      Policy: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          name: { type: 'string' },
          description: { type: 'string' },
          status: { type: 'string', enum: ['draft', 'active', 'inactive', 'archived'] },
          version: { type: 'integer' },
          created_at: { type: 'string', format: 'date-time' },
          updated_at: { type: 'string', format: 'date-time' },
        },
      },
      PolicyInput: {
        type: 'object',
        required: ['name'],
        properties: {
          name: { type: 'string' },
          description: { type: 'string' },
          status: { type: 'string', enum: ['draft', 'active', 'inactive', 'archived'] },
        },
      },
      PolicyList: {
        type: 'object',
        properties: {
          data: { type: 'array', items: { $ref: '#/components/schemas/Policy' } },
          limit: { type: 'integer' },
          offset: { type: 'integer' },
        },
      },
      Rule: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          policy_id: { type: 'string', format: 'uuid' },
          condition_json: { type: 'object' },
          action: { type: 'string' },
          priority: { type: 'integer' },
          created_at: { type: 'string', format: 'date-time' },
        },
      },
      RuleInput: {
        type: 'object',
        required: ['condition_json', 'action'],
        properties: {
          condition_json: { type: 'object' },
          action: { type: 'string' },
          priority: { type: 'integer', default: 0 },
        },
      },
      RuleList: {
        type: 'object',
        properties: { data: { type: 'array', items: { $ref: '#/components/schemas/Rule' } } },
      },
      Binding: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          policy_id: { type: 'string', format: 'uuid' },
          entity_type: { type: 'string' },
          entity_id: { type: 'string' },
          effective_from: { type: 'string', format: 'date-time' },
          effective_to: { type: 'string', format: 'date-time', nullable: true },
          created_at: { type: 'string', format: 'date-time' },
        },
      },
      BindingInput: {
        type: 'object',
        required: ['entity_type', 'entity_id'],
        properties: {
          entity_type: { type: 'string' },
          entity_id: { type: 'string' },
          effective_from: { type: 'string', format: 'date-time' },
          effective_to: { type: 'string', format: 'date-time' },
        },
      },
      BindingList: {
        type: 'object',
        properties: { data: { type: 'array', items: { $ref: '#/components/schemas/Binding' } } },
      },
      Error: {
        type: 'object',
        properties: { error: { type: 'string' } },
      },
    },
  },
};
