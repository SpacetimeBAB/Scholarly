// The big fields and their subfields shown in onboarding. Labels only: the server turns a chosen label into OpenAlex topics.
export const TAXONOMY: Array<{ field: string; subfields: string[] }> = [
  { field: 'Physics', subfields: ['Cosmology', 'Plasma physics', 'Quantum physics', 'Particle physics', 'Astrophysics', 'Condensed matter'] },
  { field: 'Mathematics', subfields: ['Topology', 'Number theory', 'Probability', 'Algebra', 'Applied mathematics'] },
  { field: 'Biology', subfields: ['Genetics', 'Ecology', 'Microbiology', 'Cell biology', 'Evolution', 'Neuroscience'] },
  { field: 'Chemistry', subfields: ['Organic chemistry', 'Materials chemistry', 'Biochemistry', 'Electrochemistry'] },
  { field: 'Computer science', subfields: ['Machine learning', 'Cybersecurity', 'Computer vision', 'Human-computer interaction', 'Robotics'] },
  { field: 'Engineering', subfields: ['Aerospace engineering', 'Biomedical engineering', 'Electrical engineering', 'Civil engineering'] },
  { field: 'Medicine', subfields: ['Immunology', 'Oncology', 'Public health', 'Epidemiology'] },
  { field: 'Earth and environment', subfields: ['Climate science', 'Geology', 'Oceanography', 'Sustainability'] },
  { field: 'Psychology', subfields: ['Cognitive psychology', 'Developmental psychology', 'Neuroscience of behavior'] },
  { field: 'Economics', subfields: ['Behavioral economics', 'Econometrics', 'Development economics'] },
];
