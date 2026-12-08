import { useState } from 'react';

export function useCrudFeedback() {
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  function showError(message) {
    setError(message);
  }

  function clearFeedback() {
    setError('');
    setNotice('');
  }

  return { error, notice, setNotice, showError, clearFeedback };
}
