import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test39Main: RegisteredTest = {
  id: "test-39-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test39Main;
