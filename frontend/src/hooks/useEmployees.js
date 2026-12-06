import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as employeeApi from '../api/employeeApi';

// TanStack Query keys. Everything about employees starts with 'employees', so after any change
// one invalidateQueries({ queryKey: ['employees'] }) refreshes the list, searches and details.
export const employeeKeys = {
    all: ['employees'],
    list: (searchTerms) => ['employees', 'list', searchTerms],
    detail: (employeeId) => ['employees', 'detail', employeeId],
};

// The list page: plain list when there's no search, search endpoint when there is
export function useEmployeeList({ department = '', position = '' }) {
    const isSearching = Boolean(department || position);
    return useQuery({
        queryKey: employeeKeys.list({ department, position }),
        queryFn: () => (isSearching ? employeeApi.searchEmployees({ department, position }) : employeeApi.fetchEmployees()),
        placeholderData: (previousData) => previousData, // keep old rows on screen while a new search loads
    });
}

export function useEmployee(employeeId) {
    return useQuery({
        queryKey: employeeKeys.detail(employeeId),
        queryFn: () => employeeApi.fetchEmployee(employeeId),
        enabled: Boolean(employeeId),
    });
}

// Create or update, then upload the picture if one was chosen.
// The picture is a separate request because the employee JSON goes through strict validators,
// while files go through Multer. If the picture fails, the employee is still saved.
export function useSaveEmployee() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async ({ employeeId, employeeFields, pictureFile }) => {
            const savedEmployee = employeeId
                ? await employeeApi.updateEmployee(employeeId, employeeFields)
                : await employeeApi.createEmployee(employeeFields);
            if (!pictureFile) return savedEmployee;
            try {
                return await employeeApi.uploadEmployeePicture(savedEmployee.id, pictureFile);
            } catch (uploadError) {
                // Tell the page the employee DID save, so it doesn't let the user create a duplicate
                uploadError.savedEmployee = savedEmployee;
                throw uploadError;
            }
        },
        onSettled: () => queryClient.invalidateQueries({ queryKey: employeeKeys.all }),
    });
}

export function useDeleteEmployee() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: employeeApi.deleteEmployee,
        onSuccess: () => queryClient.invalidateQueries({ queryKey: employeeKeys.all }),
    });
}
