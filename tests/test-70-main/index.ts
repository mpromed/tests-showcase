import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test70Main: RegisteredTest = {
  id: "test-70-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test70Main;
