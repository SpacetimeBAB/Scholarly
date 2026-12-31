// A project's id: which grant database it came from, then that database's number.
export const isProjectId = (value: string) => /^(nsf|nih)-\d{1,12}$/.test(value);
