import { useState, useEffect } from 'react';
import {
  collection,
  onSnapshot,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  limit,
  serverTimestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { CustomerRegistration } from '../types/customer';

const COLLECTION_NAME = 'customers';

export function useCustomers(listenForAdmin = false) {
  const [customers, setCustomers] = useState<CustomerRegistration[]>([]);
  const [loading, setLoading] = useState(listenForAdmin);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!listenForAdmin) {
      setCustomers([]);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    try {
      const q = query(
        collection(db, COLLECTION_NAME),
        orderBy('createdAtTimestamp', 'desc'),
        limit(250)
      );
      const unsubscribe = onSnapshot(
        q,
        (snapshot) => {
          const loaded: CustomerRegistration[] = [];
          snapshot.forEach((docSnap) => {
            const data = docSnap.data() as CustomerRegistration;
            loaded.push({
              ...data,
              id: docSnap.id,
            });
          });
          setCustomers(loaded);
          setLoading(false);
          setError(null);
        },
        (err: any) => {
          console.error('Error fetching customers from Firestore:', err);
          setError(err.message);
          setLoading(false);
          if (err?.code === 'permission-denied') {
            handleFirestoreError(err, OperationType.LIST, COLLECTION_NAME);
          }
        }
      );

      return () => unsubscribe();
    } catch (err: any) {
      console.error('Firestore init error:', err);
      setError(err.message || 'Failed to initialize Firestore');
      setLoading(false);
    }
  }, [listenForAdmin]);

  const addCustomer = async (
    data: Omit<CustomerRegistration, 'id' | 'createdAt' | 'createdAtTimestamp' | 'status'>
  ) => {
    const id = `cust_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const now = new Date();

    const clamp = (val: unknown, max: number): string =>
      typeof val === 'string' ? val.trim().slice(0, max) : '';

    const customerObj = {
      id,
      name: clamp(data.name, 120) || 'Client',
      countryCode: clamp(data.countryCode, 10) || 'EG',
      countryDialCode: clamp(data.countryDialCode, 10) || '+20',
      countryName: clamp(data.countryName, 100) || 'Egypt',
      rawPhoneNumber: clamp(data.rawPhoneNumber, 30),
      fullInternationalPhone: clamp(data.fullInternationalPhone, 30),
      email: clamp(data.email, 160),
      selectedPlanId: clamp(data.selectedPlanId, 128) || 'plan-default',
      selectedPlanName: clamp(data.selectedPlanName, 160) || 'Coaching Plan',
      selectedPlanDuration: clamp(data.selectedPlanDuration, 100) || '1 Month',
      selectedPlanPrice: clamp(data.selectedPlanPrice, 100) || '-',
      fitnessGoal: clamp(data.fitnessGoal, 300),
      trainingExperience: clamp(data.trainingExperience, 300),
      notes: clamp(data.notes, 1000),
      status: 'new' as const,
      createdAt: now.toISOString(),
      createdAtTimestamp: now.getTime(),
    };

    try {
      await setDoc(doc(db, COLLECTION_NAME, id), {
        ...customerObj,
        _serverTimestamp: serverTimestamp(),
      });
      return { success: true, id };
    } catch (err: any) {
      console.error('Failed to save customer to Firestore:', err);
      if (err?.code === 'permission-denied') {
        handleFirestoreError(err, OperationType.CREATE, `${COLLECTION_NAME}/${id}`);
      }
      return { success: false, error: err.message };
    }
  };

  const updateCustomerStatus = async (customerId: string, status: CustomerRegistration['status']) => {
    try {
      const customerRef = doc(db, COLLECTION_NAME, customerId);
      await updateDoc(customerRef, { status });
      return { success: true };
    } catch (err: any) {
      console.error('Failed to update customer status:', err);
      if (err?.code === 'permission-denied') {
        handleFirestoreError(err, OperationType.UPDATE, `${COLLECTION_NAME}/${customerId}`);
      }
      return { success: false, error: err.message };
    }
  };

  const deleteCustomer = async (customerId: string) => {
    try {
      await deleteDoc(doc(db, COLLECTION_NAME, customerId));
      return { success: true };
    } catch (err: any) {
      console.error('Failed to delete customer:', err);
      if (err?.code === 'permission-denied') {
        handleFirestoreError(err, OperationType.DELETE, `${COLLECTION_NAME}/${customerId}`);
      }
      return { success: false, error: err.message };
    }
  };

  const newCustomersCount = customers.filter((c) => c.status === 'new').length;

  return {
    customers,
    loading,
    error,
    addCustomer,
    updateCustomerStatus,
    deleteCustomer,
    newCustomersCount,
  };
}
