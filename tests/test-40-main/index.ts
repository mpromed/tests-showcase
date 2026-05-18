import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test40Main: RegisteredTest = {
  id: "test-40-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test40Main;
