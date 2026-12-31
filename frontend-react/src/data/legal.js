// Who customers deal with, as the Consumer Protection (E-Commerce) Rules, 2020
// (rules 4 and 7) require it to be shown. Every legal page reads it from here.
import { CONTACT_EMAIL, PHONE_NUMBER } from './schemas';

export const LEGAL = {
  brand: 'MilQuuFresh',
  // TODO(owner): confirm the registered name, address and grievance officer.
  legalName: 'MilQuuFresh (proprietor: Sudarshan Aher)',
  address: 'Lakhani Centrium, Sector 15, CBD Belapur, Navi Mumbai, Maharashtra 400614, India',
  grievanceOfficer: 'Sudarshan Aher',
  grievanceDesignation: 'Founder and Grievance Officer',
  fssai: '21526024002768',
  email: CONTACT_EMAIL,
  phone: PHONE_NUMBER,
  phoneDisplay: '+91 87670 67884',
  updated: '31 December 2026',
};
