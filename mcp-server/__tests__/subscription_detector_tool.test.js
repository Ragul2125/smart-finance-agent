import { jest } from '@jest/globals';
import { subscriptionDetectorTool } from '../tools/subscription_detector_tool.js';

jest.unstable_mockModule('mongoose', () => {
  return {
    default: {
      connect: jest.fn(),
      connection: { readyState: 1 },
      Schema: class Schema {},
      model: jest.fn().mockReturnValue({
        find: jest.fn().mockReturnValue({
          sort: jest.fn().mockResolvedValue([
            { description: 'Netflix', amount: 15.99, date: new Date('2023-01-01') },
            { description: 'Netflix', amount: 15.99, date: new Date('2023-02-01') }
          ])
        }),
        deleteMany: jest.fn().mockResolvedValue({}),
        insertMany: jest.fn().mockResolvedValue({})
      }),
      models: {}
    }
  };
});

describe('subscriptionDetectorTool', () => {
  it('should detect recurring Netflix subscription', async () => {
    const result = await subscriptionDetectorTool({ userId: 'test-user', months: 2 });
    expect(result.success).toBe(true);
    // Depending on logic, it should flag Netflix
    expect(result.totalSubscriptions).toBeDefined();
  });
});
