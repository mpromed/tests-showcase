import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test34Main: RegisteredTest = {
  id: "test-34-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test34Main;

