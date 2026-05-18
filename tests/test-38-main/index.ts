import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test38Main: RegisteredTest = {
  id: "test-38-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test38Main;
