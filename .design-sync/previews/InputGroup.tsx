import {
  EyeIcon,
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
  InputGroupTextarea,
  SearchIcon,
} from 'easyreachout-ui';

export const Search = () => (
  <InputGroup>
    <InputGroupInput
      type="search"
      placeholder="Search jobs"
      aria-label="Search jobs"
    />
    <InputGroupAddon>
      <SearchIcon />
    </InputGroupAddon>
  </InputGroup>
);

export const PasswordWithButton = () => (
  <InputGroup>
    <InputGroupInput
      type="password"
      defaultValue="local-password"
      aria-label="Password"
    />
    <InputGroupAddon align="inline-end">
      <InputGroupButton size="icon-xs" aria-label="Show password">
        <EyeIcon />
      </InputGroupButton>
    </InputGroupAddon>
  </InputGroup>
);

export const WithText = () => (
  <InputGroup>
    <InputGroupInput defaultValue="8" aria-label="Salary" />
    <InputGroupAddon align="inline-end">
      <InputGroupText>LPA</InputGroupText>
    </InputGroupAddon>
  </InputGroup>
);

export const TextareaWithFooter = () => (
  <InputGroup>
    <InputGroupTextarea placeholder="Paste a job post" aria-label="Job post" />
    <InputGroupAddon align="block-end">
      <InputGroupText>Up to 5,000 characters</InputGroupText>
    </InputGroupAddon>
  </InputGroup>
);
