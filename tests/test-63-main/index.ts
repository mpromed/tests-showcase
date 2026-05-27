import TestComponent from "./TestComponent";
import testConfig from "./test-config.json";
import type { RegisteredTest } from "../registry";

export const test63Main: RegisteredTest = {
  id: "test-63-main",
  config: testConfig as RegisteredTest["config"],
  component: TestComponent,
};

export default test63Main;
