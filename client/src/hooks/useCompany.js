import { useContext } from 'react';
import { CompanyContext } from '../context/CompanyContext.jsx';

export const useCompany = () => {
  const ctx = useContext(CompanyContext);
  if (!ctx) {
    throw new Error('useCompany must be used inside a CompanyProvider');
  }
  return ctx;
};

