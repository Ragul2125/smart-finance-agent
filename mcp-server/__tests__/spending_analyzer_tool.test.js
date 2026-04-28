import { jest } from '@jest/globals';
import { spendingAnalyzerTool } from '../tools/spending_analyzer_tool.js';

jest.unstable_mockModule('mongoose', () => {
  return {
    default: {
      connect: jest.fn(),
      connection: { readyState: 1 },
      Schema: class Schema {},
      model: jest.fn().mockReturnValue({
        find: jest.fn().mockImplementation((query) => {
          if (query?.type === 'debit') {
            return {
              sort: jest.fn().mockResolvedValue([
                { amount: 50, category: 'Food', date: new Date(), isWeekend: false, type: 'debit', month: '2023-01', dayOfWeek: 'Monday' },
                { amount: 100, category: 'Shopping', date: new Date(), isWeekend: true, type: 'debit', month: '2023-01', dayOfWeek: 'Saturday' }
              ])
            };
          }
          return Promise.resolve([ { amount: 5000, type: 'credit' } ]);
        })
      }),
      models: {}
    }
  };
});

describe('spendingAnalyzerTool', () => {
  it('should analyze spending accurately', async () => {
    const result = await spendingAnalyzerTool({ userId: 'test-user', period: 'monthly' });
    expect(result.success).toBe(true);
    expect(result.summary.totalExpenses).toBeGreaterThan(0);
    expect(result.categoryBreakdown.Food).toBe(50);
    expect(result.categoryBreakdown.Shopping).toBe(100);
  });
});
