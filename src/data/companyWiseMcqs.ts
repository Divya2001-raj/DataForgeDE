import { CompanyRoleId } from './companyWise';
import {
  CE_MCQ_SUBJECTS,
  CompanyWiseMcqQuestion,
  CompanyWiseMcqSubject,
  DE_MCQ_SUBJECTS,
} from './companyWiseMcqsTypes';
import { DE_100_MCQS } from './companyWiseMcqsDe';
import { CE_100_MCQS } from './companyWiseMcqsCe';

export type { CompanyWiseMcqQuestion, CompanyWiseMcqSubject };
export { DE_MCQ_SUBJECTS, CE_MCQ_SUBJECTS, DE_100_MCQS, CE_100_MCQS };

export const ALL_COMPANY_WISE_MCQS: CompanyWiseMcqQuestion[] = [
  ...DE_100_MCQS,
  ...CE_100_MCQS,
];

export function getCompanyRoleMcqSubjects(
  roleId: CompanyRoleId
): CompanyWiseMcqSubject[] {
  return roleId === 'cloud-engineer-data-ai'
    ? CE_MCQ_SUBJECTS
    : DE_MCQ_SUBJECTS;
}

export function getCompanyRoleMcqs(
  roleId: CompanyRoleId
): CompanyWiseMcqQuestion[] {
  return roleId === 'cloud-engineer-data-ai' ? CE_100_MCQS : DE_100_MCQS;
}
