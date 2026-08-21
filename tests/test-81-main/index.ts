import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test81Main: RegisteredTest = {
  id: "test-81-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test81Main;
