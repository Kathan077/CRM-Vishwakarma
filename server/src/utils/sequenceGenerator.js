/**
 * Atomically generates sequential company-scoped numbers like LD-VP1-0001, QT-VP1-0001, ORD-VP1-0001.
 */
export const getNextSequenceNumber = async (
  CounterModel,
  key,
  prefixLabel,
  companyCodePrefix,
  options = {}
) => {
  const { startNumber = 1, customSeriesPrefix = '' } = options || {};
  const minStart = Math.max(1, Number(startNumber || 1));

  let doc;
  const existing = await CounterModel.findOne({ key }).lean();
  if (!existing) {
    let seedBase = minStart;
    if (key.includes('_')) {
      const legacyKey = key.split('_')[0];
      const legacy = await CounterModel.findOne({ key: legacyKey }).lean();
      if (legacy?.seq && legacy.seq >= seedBase) {
        seedBase = legacy.seq + 1;
      }
    }
    if (seedBase > 1) {
      doc = await CounterModel.findOneAndUpdate(
        { key },
        { $setOnInsert: { seq: seedBase } },
        { new: true, upsert: true }
      );
    }
  }

  if (!doc) {
    doc = await CounterModel.findOneAndUpdate(
      { key },
      { $inc: { seq: 1 } },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
  }

  const padded = String(doc.seq).padStart(4, '0');
  const trimmedSeries = String(customSeriesPrefix || '').trim();
  if (trimmedSeries) {
    return trimmedSeries.endsWith('-') || trimmedSeries.endsWith('/')
      ? `${trimmedSeries}${padded}`
      : `${trimmedSeries}-${padded}`;
  }
  return `${prefixLabel}-${companyCodePrefix}-${padded}`;
};

