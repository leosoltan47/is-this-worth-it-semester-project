import { formatDeltaAmount } from '../screens/VerdictScreen';

describe('formatDeltaAmount', () => {
  it('returns an absolute money delta because the arrow already conveys direction', () => {
    expect(formatDeltaAmount('₺190', '₺200', 'en')).toBe('10 ₺');
    expect(formatDeltaAmount('₺210', '₺200', 'en')).toBe('10 ₺');
  });
});
