import {
  Avatar, Box, Button, Checkbox, Flex, FormControl, FormLabel, HStack, Input,
  InputGroup, InputRightElement, Modal, ModalBody, ModalCloseButton,
  ModalContent, ModalFooter, ModalHeader, ModalOverlay, SimpleGrid,
  Spinner, Stack, Text, useDisclosure, useToast,
} from "@chakra-ui/react";
import {
  IconMail, IconPhone, IconPlus, IconShieldCheck, IconUserCog, IconUsers,
} from "@tabler/icons-react";
import {
  AdminCard, AdminSelect, AdminStack, Metric, PageIntro, PrimaryButton,
  SearchInput, SoftBadge, ToolbarCard,
} from "components/AdminUI/AdminPage";
import {
  useCreateTeamMemberMutation, useToggleTeamMemberStatusMutation,
  useUpdateTeamMemberPermissionsMutation,
  useUserTeamMembers, useUsersWithRoleUser,
} from "hooks/useUsers";
import { useEffect, useMemo, useState } from "react";

const memberRoles = [
  { value: "employee", label: "Employee" },
  { value: "manager", label: "Manager" },
  { value: "support", label: "Support" },
  { value: "operations", label: "Operations" },
];

const permissionOptions = [
  { key: "dashboard", label: "Dashboard" },
  { key: "orders", label: "View orders" },
  { key: "createOrder", label: "Create orders" },
  { key: "reports", label: "Reports" },
  { key: "billing", label: "Billing & wallet" },
  { key: "operations", label: "NDR & RTO" },
  { key: "warehouse", label: "Warehouse" },
  { key: "reconciliation", label: "Reconciliation" },
  { key: "integrations", label: "Integrations" },
  { key: "tools", label: "Tools" },
  { key: "support", label: "Support" },
  { key: "settings", label: "Settings" },
];

const rolePermissionKeys = {
  employee: ["dashboard", "orders", "createOrder", "tools", "support"],
  manager: permissionOptions.map((permission) => permission.key),
  support: ["dashboard", "orders", "operations", "support"],
  operations: [
    "dashboard", "orders", "createOrder", "operations", "warehouse",
    "reconciliation", "integrations", "tools",
  ],
};

const permissionsForRole = (role) =>
  Object.fromEntries(
    permissionOptions.map(({ key }) => [key, (rolePermissionKeys[role] || []).includes(key)]),
  );

const emptyForm = {
  sellerId: "", name: "", email: "", phone: "", password: "", role: "employee",
  moduleAccess: permissionsForRole("employee"),
};

const sellerLabel = (seller) =>
  seller?.companyInfo?.brandName || seller?.companyInfo?.businessName ||
  seller?.companyInfo?.contactPerson || seller?.contactPerson || seller?.name ||
  seller?.email || "Seller";

const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-IN", {
    day: "numeric", month: "short", year: "numeric",
  });
};

export default function TeamMembersPage() {
  const toast = useToast();
  const addMemberModal = useDisclosure();
  const permissionsModal = useDisclosure();
  const [selectedSellerId, setSelectedSellerId] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [permissionMember, setPermissionMember] = useState(null);
  const [permissionState, setPermissionState] = useState({});
  const [showPassword, setShowPassword] = useState(false);

  const { data: sellersResponse, isLoading: sellersLoading } = useUsersWithRoleUser({
    page: 1, perPage: 500, sortBy: "createdAt", sortOrder: "desc",
  });
  const sellers = sellersResponse?.data || [];

  useEffect(() => {
    if (!selectedSellerId && sellers.length) setSelectedSellerId(sellers[0].id);
  }, [selectedSellerId, sellers]);

  const filters = useMemo(() => ({ search, status }), [search, status]);
  const {
    data: teamResponse, isLoading: membersLoading,
    isFetching: membersFetching, refetch,
  } = useUserTeamMembers(selectedSellerId, 1, 100, filters);
  const members = teamResponse?.members || [];
  const totalCount = teamResponse?.totalCount || 0;
  const activeCount = members.filter((member) => member.isActive).length;
  const createMember = useCreateTeamMemberMutation();
  const toggleStatus = useToggleTeamMemberStatusMutation();
  const updatePermissions = useUpdateTeamMemberPermissionsMutation();

  const openAddMember = () => {
    setForm({ ...emptyForm, sellerId: selectedSellerId || sellers[0]?.id || "" });
    setShowPassword(false);
    addMemberModal.onOpen();
  };

  const closeAddMember = () => {
    setForm(emptyForm);
    setShowPassword(false);
    addMemberModal.onClose();
  };

  const setPermissionValue = (setter, key, checked) => {
    setter((current) => ({ ...current, [key]: checked }));
  };

  const openPermissions = (member) => {
    const savedAccess = member.moduleAccess || {};
    const hasSavedPermissions = Object.values(savedAccess).some(Boolean);
    setPermissionMember(member);
    setPermissionState(
      hasSavedPermissions ? { ...permissionsForRole(member.role), ...savedAccess } : permissionsForRole(member.role),
    );
    permissionsModal.onOpen();
  };

  const closePermissions = () => {
    setPermissionMember(null);
    setPermissionState({});
    permissionsModal.onClose();
  };

  const handlePermissionUpdate = async () => {
    if (!permissionMember) return;
    if (!Object.values(permissionState).some(Boolean)) {
      toast({ status: "warning", title: "Select at least one permission" });
      return;
    }
    try {
      await updatePermissions.mutateAsync({
        userId: selectedSellerId,
        memberId: permissionMember.id,
        moduleAccess: permissionState,
      });
      closePermissions();
      toast({ status: "success", title: "Permissions updated" });
      refetch();
    } catch (error) {
      toast({
        status: "error", title: "Permissions could not be updated",
        description: error.response?.data?.message || error.message,
      });
    }
  };

  const handleCreate = async () => {
    const name = form.name.trim();
    const email = form.email.trim().toLowerCase();
    const phone = form.phone.trim();
    if (!form.sellerId || !name || !email || !form.password) {
      toast({
        status: "warning", title: "Required details missing",
        description: "Seller, name, email and password are required.",
      });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast({ status: "warning", title: "Enter a valid email address" });
      return;
    }
    if (phone && !/^\d{10}$/.test(phone)) {
      toast({ status: "warning", title: "Phone number must contain 10 digits" });
      return;
    }
    if (form.password.length < 6) {
      toast({ status: "warning", title: "Password must be at least 6 characters" });
      return;
    }
    if (!Object.values(form.moduleAccess).some(Boolean)) {
      toast({ status: "warning", title: "Select at least one permission" });
      return;
    }
    try {
      await createMember.mutateAsync({
        userId: form.sellerId,
        payload: {
          name, email, phone: phone || undefined, password: form.password,
          role: form.role, moduleAccess: form.moduleAccess,
        },
      });
      setSelectedSellerId(form.sellerId);
      setSearch("");
      setStatus("");
      closeAddMember();
      toast({
        status: "success", title: "Team member added",
        description: `${name} can now sign in with the new account.`,
      });
    } catch (error) {
      toast({
        status: "error", title: "Team member could not be added",
        description: error.response?.data?.message || error.message || "Please try again.",
        duration: 5000, isClosable: true,
      });
    }
  };

  const handleStatusToggle = async (member) => {
    try {
      await toggleStatus.mutateAsync({
        userId: selectedSellerId, memberId: member.id, isActive: !member.isActive,
      });
      toast({
        status: "success",
        title: member.isActive ? "Team member deactivated" : "Team member activated",
      });
      refetch();
    } catch (error) {
      toast({
        status: "error", title: "Status could not be updated",
        description: error.response?.data?.message || error.message,
      });
    }
  };

  const selectedSeller = sellers.find((seller) => seller.id === selectedSellerId);

  return (
    <AdminStack>
      <PageIntro
        icon={IconUserCog}
        title="Team Members"
        subtitle="Create staff accounts for a seller and manage their access status."
        right={
          <HStack spacing="26px" wrap="wrap">
            <Metric icon={IconUsers} value={totalCount} label="total" />
            <Metric icon={IconShieldCheck} value={activeCount} label="active" color="#00A881" />
            <PrimaryButton
              leftIcon={<IconPlus size={18} />} onClick={openAddMember}
              isDisabled={!sellers.length}
            >
              Add team member
            </PrimaryButton>
          </HStack>
        }
      />

      <ToolbarCard>
        <Flex gap="10px" wrap="wrap">
          <AdminSelect
            value={selectedSellerId} onChange={setSelectedSellerId}
            maxW="300px" aria-label="Select seller"
          >
            {!sellers.length ? <option value="">No sellers available</option> : null}
            {sellers.map((seller) => (
              <option key={seller.id} value={seller.id}>
                {sellerLabel(seller)}{seller.email ? ` — ${seller.email}` : ""}
              </option>
            ))}
          </AdminSelect>
          <SearchInput
            value={search} onChange={setSearch}
            placeholder="Search by name, email or phone" maxW="480px"
          />
          <AdminSelect value={status} onChange={setStatus} maxW="180px">
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </AdminSelect>
        </Flex>
      </ToolbarCard>

      {sellersLoading || membersLoading || membersFetching ? (
        <Flex justify="center" py="60px"><Spinner color="#00A881" /></Flex>
      ) : !selectedSellerId ? (
        <AdminCard p="32px"><Text>No seller is available.</Text></AdminCard>
      ) : !members.length ? (
        <AdminCard p="32px" textAlign="center">
          <Text fontWeight="700">No team members found</Text>
          <Text color="#607397" mt="5px">
            Add the first team member for {sellerLabel(selectedSeller)}.
          </Text>
        </AdminCard>
      ) : (
        <SimpleGrid columns={{ base: 1, xl: 2 }} spacing="20px" maxW="1035px">
          {members.map((member) => {
            const permissions = Object.values(member.moduleAccess || {}).filter(Boolean).length;
            return (
              <AdminCard key={member.id} p="25px">
                <HStack align="flex-start" spacing="18px">
                  <Avatar
                    name={member.name || member.email} size="lg"
                    bg="linear-gradient(135deg, #7259E8 0%, #F47A39 100%)"
                    color="#FFFFFF" fontWeight="800"
                  />
                  <Box flex="1" minW={0}>
                    <HStack spacing="14px" mb="5px" wrap="wrap">
                      <Text fontSize="18px" fontWeight="800" wordBreak="break-word">
                        {member.name}
                      </Text>
                      <SoftBadge colorScheme={member.isActive ? "green" : "red"}>
                        {member.isActive ? "Active" : "Inactive"}
                      </SoftBadge>
                    </HStack>
                    <Text color="#607397" fontSize="15px" textTransform="capitalize">
                      {member.role || "Employee"}
                    </Text>
                  </Box>
                </HStack>
                <Stack spacing="9px" mt="25px" color="#607397" fontSize="15px">
                  <HStack><IconMail size={16} /><Text wordBreak="break-all">{member.email}</Text></HStack>
                  <HStack><IconPhone size={16} /><Text>{member.phone || "Not provided"}</Text></HStack>
                </Stack>
                <SimpleGrid columns={2} spacing="14px" mt="22px">
                  <AdminCard p="14px 16px" borderRadius="16px" bg="#FAFBFE">
                    <Text color="#607397" fontSize="13px">Seller</Text>
                    <Text fontSize="15px" fontWeight="800" noOfLines={1}>
                      {sellerLabel(selectedSeller)}
                    </Text>
                  </AdminCard>
                  <AdminCard p="14px 16px" borderRadius="16px" bg="#FAFBFE">
                    <Text color="#607397" fontSize="13px">Permissions</Text>
                    <Text fontSize="22px" fontWeight="800">{permissions}</Text>
                  </AdminCard>
                </SimpleGrid>
                <Flex
                  mt="16px" pt="13px" borderTop="1px solid #E5EAF3"
                  justify="space-between" align="center" gap="12px"
                  color="#607397" fontSize="13px"
                >
                  <Text>Updated {formatDate(member.updatedAt || member.createdAt)}</Text>
                  <HStack spacing="8px">
                    <Button size="xs" variant="outline" onClick={() => openPermissions(member)}>
                      Manage permissions
                    </Button>
                    <Button
                      size="xs" variant="outline" colorScheme={member.isActive ? "red" : "green"}
                      onClick={() => handleStatusToggle(member)} isLoading={toggleStatus.isPending}
                    >
                      {member.isActive ? "Deactivate" : "Activate"}
                    </Button>
                  </HStack>
                </Flex>
              </AdminCard>
            );
          })}
        </SimpleGrid>
      )}

      <Modal isOpen={addMemberModal.isOpen} onClose={closeAddMember} isCentered size="lg">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>Add team member</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <Stack spacing="16px">
              <FormControl isRequired>
                <FormLabel>Seller</FormLabel>
                <AdminSelect
                  value={form.sellerId}
                  onChange={(sellerId) => setForm((current) => ({ ...current, sellerId }))}
                  maxW="100%"
                >
                  <option value="">Select seller</option>
                  {sellers.map((seller) => (
                    <option key={seller.id} value={seller.id}>{sellerLabel(seller)}</option>
                  ))}
                </AdminSelect>
              </FormControl>
              <FormControl isRequired>
                <FormLabel>Name</FormLabel>
                <Input
                  value={form.name}
                  onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                  placeholder="Full name" maxLength={100}
                />
              </FormControl>
              <FormControl isRequired>
                <FormLabel>Email</FormLabel>
                <Input
                  type="email" value={form.email}
                  onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
                  placeholder="name@example.com" maxLength={100}
                />
              </FormControl>
              <FormControl>
                <FormLabel>Phone</FormLabel>
                <Input
                  type="tel" inputMode="numeric" value={form.phone}
                  onChange={(event) => setForm((current) => ({
                    ...current, phone: event.target.value.replace(/\D/g, "").slice(0, 10),
                  }))}
                  placeholder="10-digit phone number"
                />
              </FormControl>
              <FormControl isRequired>
                <FormLabel>Temporary password</FormLabel>
                <InputGroup>
                  <Input
                    type={showPassword ? "text" : "password"} value={form.password}
                    onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))}
                    placeholder="Minimum 6 characters"
                  />
                  <InputRightElement width="4.5rem">
                    <Button size="sm" variant="ghost" onClick={() => setShowPassword((value) => !value)}>
                      {showPassword ? "Hide" : "Show"}
                    </Button>
                  </InputRightElement>
                </InputGroup>
              </FormControl>
              <FormControl isRequired>
                <FormLabel>Role</FormLabel>
                <AdminSelect
                  value={form.role}
                  onChange={(role) => setForm((current) => ({
                    ...current, role, moduleAccess: permissionsForRole(role),
                  }))}
                  maxW="100%"
                >
                  {memberRoles.map((role) => (
                    <option key={role.value} value={role.value}>{role.label}</option>
                  ))}
                </AdminSelect>
              </FormControl>
              <FormControl isRequired>
                <Flex justify="space-between" align="center" mb="8px">
                  <FormLabel mb={0}>
                    Permissions ({Object.values(form.moduleAccess).filter(Boolean).length} selected)
                  </FormLabel>
                  <Button
                    size="xs" variant="ghost"
                    onClick={() => setForm((current) => ({
                      ...current,
                      moduleAccess: Object.fromEntries(
                        permissionOptions.map(({ key }) => [key, true]),
                      ),
                    }))}
                  >
                    Select all
                  </Button>
                </Flex>
                <SimpleGrid columns={{ base: 1, sm: 2 }} spacing="9px">
                  {permissionOptions.map((permission) => (
                    <Checkbox
                      key={permission.key}
                      isChecked={Boolean(form.moduleAccess[permission.key])}
                      onChange={(event) => setForm((current) => ({
                        ...current,
                        moduleAccess: {
                          ...current.moduleAccess,
                          [permission.key]: event.target.checked,
                        },
                      }))}
                      colorScheme="green"
                    >
                      {permission.label}
                    </Checkbox>
                  ))}
                </SimpleGrid>
              </FormControl>
            </Stack>
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={closeAddMember}>Cancel</Button>
            <Button colorScheme="green" onClick={handleCreate} isLoading={createMember.isPending}>
              Create member
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      <Modal isOpen={permissionsModal.isOpen} onClose={closePermissions} isCentered size="lg">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>Manage permissions</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <Text color="#607397" mb="16px">
              Choose what {permissionMember?.name || "this team member"} can access.
            </Text>
            <Flex justify="space-between" align="center" mb="12px">
              <Text fontWeight="700">
                {Object.values(permissionState).filter(Boolean).length} of {permissionOptions.length} selected
              </Text>
              <HStack spacing="6px">
                <Button
                  size="xs" variant="ghost"
                  onClick={() => setPermissionState(permissionsForRole(permissionMember?.role))}
                >
                  Role defaults
                </Button>
                <Button
                  size="xs" variant="ghost"
                  onClick={() => setPermissionState(Object.fromEntries(
                    permissionOptions.map(({ key }) => [key, true]),
                  ))}
                >
                  Select all
                </Button>
              </HStack>
            </Flex>
            <SimpleGrid columns={{ base: 1, sm: 2 }} spacing="12px">
              {permissionOptions.map((permission) => (
                <AdminCard key={permission.key} p="11px 13px" bg="#FAFBFE">
                  <Checkbox
                    isChecked={Boolean(permissionState[permission.key])}
                    onChange={(event) =>
                      setPermissionValue(setPermissionState, permission.key, event.target.checked)
                    }
                    colorScheme="green"
                  >
                    {permission.label}
                  </Checkbox>
                </AdminCard>
              ))}
            </SimpleGrid>
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={closePermissions}>Cancel</Button>
            <Button
              colorScheme="green" onClick={handlePermissionUpdate}
              isLoading={updatePermissions.isPending}
            >
              Save permissions
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </AdminStack>
  );
}
