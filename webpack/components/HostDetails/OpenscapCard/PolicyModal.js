import React, { useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { TypeaheadSelect } from '@patternfly/react-templates';
import {
  Alert,
  Button,
  DataList,
  DataListAction,
  DataListCell,
  DataListItem,
  DataListItemRow,
  Flex,
  FlexItem,
  Form,
  FormGroup,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  Spinner,
  Stack,
  StackItem,
} from '@patternfly/react-core';
import { useDispatch } from 'react-redux';
import { translate as __, sprintf } from 'foremanReact/common/I18n';
import { updateHost } from 'foremanReact/components/HostDetails/ActionsBar/actions';

import {
  bulkAssignPolicy,
  bulkUnassignPolicy,
} from '../../BulkActions/compliancePolicy/actions';
import { sourceForPolicy, toNumber } from './helpers';

const PolicyModal = ({
  allPolicies,
  assignedPolicies,
  availablePolicies,
  canAssignPolicies,
  hostDetails,
  hostId,
  isModalLoading,
  isModalOpen,
  onModalClose,
  onModalRefresh,
}) => {
  const dispatch = useDispatch();
  const [selectedPolicyId, setSelectedPolicyId] = useState('');
  const [selectResetKey, setSelectResetKey] = useState(0);
  const [savingPolicyId, setSavingPolicyId] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');

  const updatePolicyHosts = (policy, mode) => {
    const action = mode === 'assign' ? bulkAssignPolicy : bulkUnassignPolicy;

    setErrorMessage('');
    setSavingPolicyId(toNumber(policy.id));

    dispatch(
      action(
        {
          included: { search: `id = ${hostId}` },
          policy_id: policy.id,
        },
        () => {
          setSavingPolicyId(null);
          setSelectedPolicyId('');
          setSelectResetKey(key => key + 1);
          onModalRefresh();
          dispatch(updateHost(hostId));
        },
        error => {
          setSavingPolicyId(null);
          setErrorMessage(
            error?.response?.data?.error?.message ||
              error?.message ||
              __('Unable to update policy assignment.')
          );
        }
      )
    );
  };

  const assignPolicy = () => {
    const policy = allPolicies.find(
      currentPolicy => toNumber(currentPolicy.id) === toNumber(selectedPolicyId)
    );

    if (policy) {
      updatePolicyHosts(policy, 'assign');
    }
  };

  const unsetPolicy = policy => {
    updatePolicyHosts(policy, 'unassign');
  };

  const handleModalClose = () => {
    setSelectedPolicyId('');
    setErrorMessage('');
    onModalClose();
  };

  const hasAvailablePolicies = availablePolicies.length > 0;
  const getPolicySelectPlaceholder = () => {
    if (hasAvailablePolicies) {
      return __('Select policy');
    }

    if (allPolicies.length > 0) {
      return __('All policies assigned');
    }

    return __('No policies available');
  };
  const policySelectPlaceholder = getPolicySelectPlaceholder();

  const isPolicySelectionDisabled =
    !hasAvailablePolicies || Boolean(savingPolicyId);
  const policyOptions = useMemo(
    () =>
      availablePolicies.map(policy => ({
        value: String(policy.id),
        content: policy.name,
        selected: String(policy.id) === selectedPolicyId,
      })),
    [availablePolicies, selectedPolicyId]
  );

  const closeButton = (
    <Button
      ouiaId="openscap-policy-modal-close"
      variant="link"
      onClick={handleModalClose}
      isDisabled={Boolean(savingPolicyId)}
    >
      {__('Close')}
    </Button>
  );

  return (
    <Modal
      ouiaId="openscap-policy-modal"
      variant="medium"
      isOpen={isModalOpen}
      onClose={handleModalClose}
      hasAnimations={false}
    >
      <ModalHeader
        title={
          canAssignPolicies
            ? __('Manage compliance policies')
            : __('Compliance policies')
        }
      />
      <ModalBody>
        {errorMessage && (
          <Alert
            ouiaId="openscap-policy-update-error"
            variant="danger"
            title={errorMessage}
            isInline
          />
        )}
        {isModalLoading ? (
          <Spinner />
        ) : (
          <Stack hasGutter>
            <StackItem>
              <DataList aria-label={__('Assigned compliance policies')}>
                {assignedPolicies.length === 0 && (
                  <DataListItem aria-labelledby="openscap-no-policy">
                    <DataListItemRow>
                      <DataListCell id="openscap-no-policy">
                        {__('No policies assigned')}
                      </DataListCell>
                    </DataListItemRow>
                  </DataListItem>
                )}
                {assignedPolicies.map(policy => {
                  const source = sourceForPolicy(policy, hostDetails);
                  return (
                    <DataListItem
                      key={policy.id}
                      aria-labelledby={`openscap-policy-${policy.id}`}
                    >
                      <DataListItemRow>
                        <DataListCell id={`openscap-policy-${policy.id}`}>
                          <strong>
                            {policy.name || sprintf(__('Policy %s'), policy.id)}
                          </strong>
                          <br />
                          {sprintf(__('Source: %s'), source.label)}
                        </DataListCell>
                        {canAssignPolicies && source.isDirect && (
                          <DataListAction
                            aria-labelledby={`openscap-policy-${policy.id}`}
                            id={`openscap-policy-${policy.id}-actions`}
                          >
                            <Button
                              ouiaId={`openscap-unset-policy-${policy.id}`}
                              variant="secondary"
                              onClick={() => unsetPolicy(policy)}
                              isLoading={savingPolicyId === toNumber(policy.id)}
                              isDisabled={Boolean(savingPolicyId)}
                            >
                              {__('Unset')}
                            </Button>
                          </DataListAction>
                        )}
                      </DataListItemRow>
                    </DataListItem>
                  );
                })}
              </DataList>
            </StackItem>
            {canAssignPolicies && (
              <StackItem>
                <Form>
                  <FormGroup
                    label={__('Set direct host policy')}
                    fieldId="policy"
                  >
                    <Flex>
                      <FlexItem grow={{ default: 'grow' }}>
                        <fieldset
                          className="openscap-policy-select"
                          disabled={isPolicySelectionDisabled}
                        >
                          <TypeaheadSelect
                            id="policy"
                            key={selectResetKey}
                            initialOptions={policyOptions}
                            placeholder={policySelectPlaceholder}
                            noOptionsFoundMessage={__('No matching policies')}
                            noOptionsAvailableMessage={policySelectPlaceholder}
                            onSelect={(_event, value) =>
                              setSelectedPolicyId(value)
                            }
                            onInputChange={() => setSelectedPolicyId('')}
                            onClearSelection={() => setSelectedPolicyId('')}
                            isDisabled={isPolicySelectionDisabled}
                            popperProps={{ appendTo: 'inline' }}
                            toggleProps={{
                              'aria-label': __('Select policy'),
                              ouiaId: 'openscap-policy-select',
                            }}
                          />
                        </fieldset>
                      </FlexItem>
                      <FlexItem>
                        <Button
                          ouiaId="openscap-set-policy-button"
                          variant="primary"
                          onClick={assignPolicy}
                          isLoading={
                            savingPolicyId === toNumber(selectedPolicyId)
                          }
                          isDisabled={
                            !selectedPolicyId || isPolicySelectionDisabled
                          }
                        >
                          {__('Set')}
                        </Button>
                      </FlexItem>
                    </Flex>
                  </FormGroup>
                </Form>
              </StackItem>
            )}
          </Stack>
        )}
      </ModalBody>
      <ModalFooter>{closeButton}</ModalFooter>
    </Modal>
  );
};

PolicyModal.propTypes = {
  allPolicies: PropTypes.arrayOf(PropTypes.object).isRequired,
  assignedPolicies: PropTypes.arrayOf(PropTypes.object).isRequired,
  availablePolicies: PropTypes.arrayOf(PropTypes.object).isRequired,
  canAssignPolicies: PropTypes.bool.isRequired,
  hostDetails: PropTypes.object.isRequired,
  hostId: PropTypes.number.isRequired,
  isModalLoading: PropTypes.bool.isRequired,
  isModalOpen: PropTypes.bool.isRequired,
  onModalClose: PropTypes.func.isRequired,
  onModalRefresh: PropTypes.func.isRequired,
};

export default PolicyModal;
