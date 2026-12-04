import { expect, test } from 'bun:test'
import { parseElviaExport } from './elvia-export'

test('uses exact peak values, skips the spring DST gap, and ignores missing readings', () => {
  const month = {
    Year: 2026,
    Month: 3,
    MaxHours: [{ Id: '2026032903', Consumption: { Value: 1.999 } }],
    Days: [
      {
        Day: 29,
        Hours: [
          { Hour: 1, Id: '2026032901', Consumption: null },
          { Hour: 2, Id: '2026032902', Consumption: { Value: 0 } },
          { Hour: 3, Id: '2026032903', Consumption: { Value: 2 } },
          { Hour: 4, Id: '2026032904', Consumption: { Value: 0 } },
        ],
      },
    ],
  }
  const months = parseElviaExport(JSON.stringify({ Years: [{ Months: [month] }] }))
  expect(months.get('2026-03')).toEqual([
    { start: new Date('2026-03-29T01:00:00Z'), wattHours: 1_999 },
    { start: new Date('2026-03-29T02:00:00Z'), wattHours: 0 },
  ])
})
