import { createContext, useContext, useMemo } from 'react';
import { buildBookingConfig } from './bookingConfig.js';

export const emptyOptions = {
  assetTypes: [],
  assets: [],
  statuses: [],
  housekeepingStatuses: [],
  paymentMethods: [],
  costCategories: [],
  passThroughNames: [],
  expenseCategories: [],
  customerTypes: [],
  guestCounts: [],
  agencies: [],
  countries: [],
  statutoryReports: {},
};

const OptionsContext = createContext({
  options: emptyOptions,
  config: buildBookingConfig(emptyOptions),
  allowedResourceTypes: [],
  visibleResourceTypes: [],
  hasAssets: false,
  optionsLoaded: false,
});

export function OptionsProvider({ options = emptyOptions, children }) {
  const value = useMemo(() => {
    const config = buildBookingConfig(options);
    const loaded = (options.assetTypes || []).length > 0;
    const hasAssets = (options.assets || []).length > 0;
    const visibleResourceTypes = (options.assetTypes || [])
      .filter((t) => (options.assets || []).some((a) => a.type === t.id))
      .map((t) => t.id);
    return {
      options,
      config,
      allowedResourceTypes: config.allowedResourceTypes,
      visibleResourceTypes,
      hasAssets,
      optionsLoaded: loaded,
    };
  }, [options]);
  return <OptionsContext.Provider value={value}>{children}</OptionsContext.Provider>;
}

export function useOptions() {
  return useContext(OptionsContext);
}
