// The broker's licence of the office's founder (given by the office, 2027-01-02). Regulation 19 of the brokers' ethics
// regulations (in force 9.3.2025) asks for it in every marketing publication. One number, written from here everywhere.
export const LICENCE = '005539'
export const licenceText = lang => (lang === 'en' ? `Israeli broker's licence ${LICENCE}` : `רישיון תיווך ${LICENCE}`)
/** With the name of the person who holds it */
export const licenceLine = lang => (lang === 'en' ? `Israel Ben-Yehuda, ${licenceText('en')}` : `ישראל בן יהודה, ${licenceText('he')}`)
/** schema.org: the licence on the founder's Person node */
export const licenceNode = lang => ({
  '@type': 'EducationalOccupationalCredential', credentialCategory: 'license', name: lang === 'en' ? "Israeli real estate broker's licence" : 'רישיון תיווך במקרקעין', identifier: LICENCE,
  recognizedBy: { '@type': 'GovernmentOrganization', name: lang === 'en' ? 'Registrar of Real Estate Brokers, Israel Ministry of Justice' : 'רשם המתווכים במקרקעין, משרד המשפטים', url: 'https://www.gov.il/he/departments/topics/mediators' },
})
