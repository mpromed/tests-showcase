import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test91Main: RegisteredTest = {
  id: "test-91-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test91Main;
