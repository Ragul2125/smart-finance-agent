import { jest } from '@jest/globals';
import { budgetPlannerTool } from '../tools/budget_planner_tool.js';

// Mock mongoose to avoid actual DB connection during unit tests
jest.unstable_mockModule('mongoose', () => {
  return {
    default: {
      connect: jest.fn(),
      connection: { readyState: 1 },
      Schema: class Schema {},
      model: jest.fn().mockReturnValue({
        find: jest.fn().mockResolvedValue([]),
        findOneAndUpdate: jest.fn().mockResolvedValue({})
      }),
      models: {}
    }
  };
});

describe('budgetPlannerTool', () => {
  it('should return error for invalid income', async () => {
    const result = await budgetPlannerTool({ userId: 'test-user', monthlyIncome: 0 });
    expect(result.success).toBe(false);
    expect(result.error).toBe('Please provide a valid monthly income.');
  });

  it('should generate a 50/30/20 budget correctly', async () => {
    const result = await budgetPlannerTool({ userId: 'test-user', monthlyIncome: 5000, savingsGoal: 20 });
    
    expect(result.success).toBe(true);
    expect(result.monthlyIncome).toBe(5000);
    expect(result.budgetRule).toBe('50/30/20 (Needs/Wants/Savings)');
    expect(result.allocations.needs.amount).toBe(2500); // 50%
    expect(result.allocations.wants.amount).toBe(1500); // 30%
    expect(result.allocations.savings.amount).toBe(1000); // 20%
  });
});
